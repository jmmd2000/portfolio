import { resolve } from "$app/paths";
import { musicResultsSchema, type MusicResult } from "$lib/schemas/musicSearch";

interface SearchStatus {
  kind: "idle" | "loading" | "done" | "failed";
  /** What to say about it. Empty when there's nothing to say */
  text: string;
}

const pauseMilliseconds = 300;
const idle: SearchStatus = { kind: "idle", text: "" };

function resultCount(count: number): string {
  return count === 1 ? "1 result" : `${count} results`;
}

/** The editor's search for songs and albums. It asks once typing pauses, and an answer to older text is dropped */
export class MusicSearch {
  query = $state("");
  results = $state.raw<MusicResult[]>([]);
  status = $state.raw<SearchStatus>(idle);

  #timer: ReturnType<typeof setTimeout> | undefined;
  #request: AbortController | undefined;

  /** Empties the search, and forgets one that's waiting or on its way */
  clear(): void {
    this.#stop();
    this.query = "";
    this.results = [];
    this.status = idle;
  }

  handleInput = (): void => {
    if (this.query.trim() === "") {
      this.clear();
      return;
    }
    this.#stop();
    this.#showLoading();
    this.#timer = setTimeout(() => void this.search(), pauseMilliseconds);
  };

  /** Searches for what's in the box without waiting for a pause */
  async search(): Promise<void> {
    this.#stop();
    const query = this.query.trim();
    if (query === "") return;

    const request = new AbortController();
    this.#request = request;
    this.#showLoading();

    const response = await fetch(`${resolve("/api/admin/music")}?query=${encodeURIComponent(query)}`, { signal: request.signal }).catch(() => null);
    const answer = musicResultsSchema.safeParse(response?.ok ? await response.json().catch(() => null) : null);
    if (request.signal.aborted) return;

    if (!answer.success) {
      this.status = { kind: "failed", text: response?.status === 401 ? "Log in again." : "Spotify couldn't be reached." };
      return;
    }
    this.results = answer.data;
    this.status = { kind: "done", text: answer.data.length === 0 ? `Nothing found for “${query}”.` : resultCount(answer.data.length) };
  }

  #stop(): void {
    clearTimeout(this.#timer);
    this.#request?.abort();
  }

  #showLoading(): void {
    this.results = [];
    this.status = { kind: "loading", text: "Searching" };
  }
}
