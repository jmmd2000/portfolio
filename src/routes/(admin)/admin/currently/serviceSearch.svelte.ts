import { coverResultsSchema, lastPlayedSchema, type CoverResults, type CoverSource } from "$lib/schemas/coverSearch";
import { sourceTexts } from "./rowSource";

interface SearchStatus {
  kind: "idle" | "loading" | "done" | "failed";
  /** What to say about it. Empty when there's nothing useful to say */
  text: string;
}

const pauseMilliseconds = 300;
const idle: SearchStatus = { kind: "idle", text: "" };

function resultCount(count: number): string {
  return count === 1 ? "1 result" : `${count} results`;
}

/**
 * The search of one row. It asks once typing pauses, and an answer to older text is dropped. While the box is empty,
 * a row of games has the games last played as its results.
 */
export class ServiceSearch {
  query = $state("");
  #found = $state.raw<CoverResults>([]);
  #foundStatus = $state.raw<SearchStatus>(idle);
  #played = $state.raw<CoverResults>([]);
  #playedStatus = $state.raw<SearchStatus>(idle);
  #timer: ReturnType<typeof setTimeout> | undefined;
  #request: AbortController | undefined;
  readonly #source: () => CoverSource | null;

  constructor(source: () => CoverSource | null) {
    this.#source = source;
  }

  get #isBlank(): boolean {
    return this.query.trim() === "";
  }

  /** Whether the results are the games last played */
  get showsPlayed(): boolean {
    return this.#isBlank && this.#source() === "game";
  }

  get results(): CoverResults {
    return this.showsPlayed ? this.#played : this.#found;
  }

  get status(): SearchStatus {
    return this.showsPlayed ? this.#playedStatus : this.#foundStatus;
  }

  /** Forgets the search that's waiting or on its way. Call it when the search leaves the page */
  stop(): void {
    clearTimeout(this.#timer);
    this.#request?.abort();
  }

  clear(): void {
    this.query = "";
    this.handleInput();
  }

  handleInput = (): void => {
    this.stop();
    if (this.#isBlank) {
      this.#found = [];
      this.#foundStatus = idle;
      return;
    }
    this.#foundStatus = { kind: "loading", text: "Searching" };
    this.#timer = setTimeout(() => void this.search(), pauseMilliseconds);
  };

  /** Searches for what's in the box without waiting for a pause */
  async search(): Promise<void> {
    this.stop();
    const source = this.#source();
    const query = this.query.trim();
    if (source === null || query === "") return;

    const request = new AbortController();
    this.#request = request;
    this.#foundStatus = { kind: "loading", text: "Searching" };

    const response = await fetch(`/api/admin/covers?source=${source}&query=${encodeURIComponent(query)}`, { signal: request.signal }).catch(() => null);
    const answer = coverResultsSchema.safeParse(response?.ok ? await response.json().catch(() => null) : null);
    if (request.signal.aborted) return;

    if (!answer.success) {
      this.#found = [];
      this.#foundStatus = { kind: "failed", text: response?.status === 401 ? "Log in again." : `${sourceTexts[source].service} couldn't be reached.` };
      return;
    }
    this.#found = answer.data;
    this.#foundStatus = { kind: "done", text: answer.data.length === 0 ? `Nothing found for “${query}”.` : resultCount(answer.data.length) };
  }

  /** Loads the games last played on Steam. A failure only changes what's said, and the search still works */
  async loadPlayed(): Promise<void> {
    this.#playedStatus = { kind: "loading", text: "Loading" };
    const response = await fetch("/api/admin/covers/last-played").catch(() => null);
    const answer = lastPlayedSchema.safeParse(response?.ok ? await response.json().catch(() => null) : null);

    if (!answer.success) {
      this.#playedStatus = { kind: "failed", text: "The games last played couldn't be loaded." };
      return;
    }
    const { hasAccount, games } = answer.data;
    this.#played = games;
    if (!hasAccount) this.#playedStatus = idle;
    else this.#playedStatus = { kind: "done", text: games.length === 0 ? "Steam sent no games last played." : `${resultCount(games.length)}, last played` };
  }

  retry(): void {
    if (this.showsPlayed) void this.loadPlayed();
    else void this.search();
  }
}
