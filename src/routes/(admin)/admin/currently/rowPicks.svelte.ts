import { deserialize } from "$app/forms";
import { invalidateAll } from "$app/navigation";
import { SvelteMap } from "svelte/reactivity";
import { z } from "zod";
import { failureText } from "$lib/components/form/formResult";
import { coverSources, type CoverResults, type CoverSource } from "$lib/schemas/coverSearch";
import type { CurrentlyContent } from "$lib/schemas/currentlyRow";
import type { CurrentlyRow } from "$lib/server/content/currently";
import { fitRowText, isSameContent, pickedContent } from "./rowContent";
import { sourceTexts } from "./rowSource";

type CoverResult = CoverResults[number];

/** What a pick replaced, and what it put there */
interface Pick {
  before: CurrentlyContent;
  after: CurrentlyContent;
}

interface Notice {
  kind: "success" | "error";
  text: string;
  /** What the row holds when a success is still true */
  content?: CurrentlyContent;
}

const newRowKey = "row-new";

const copiedCoverSchema = z.object({ url: z.url() });
const addedRowSchema = z.object({ id: z.number() });
const filledRowSchema = z.object({
  before: z.object({
    title: z.string(),
    subtitle: z.string().nullable(),
    url: z.string().nullable(),
    imageURL: z.string().nullable(),
    source: z.enum(coverSources).nullable(),
  }),
});

/** Thrown when nothing was saved. Its message is for the admin */
class NotSaved extends Error {}

/** Copies a result's cover into the site's storage, and returns the copy's address */
async function copyCover(result: CoverResult): Promise<string> {
  const response = await fetch("/api/admin/covers", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ coverURL: result.coverURL, title: fitRowText(result.title) }),
  }).catch(() => null);
  if (!response || response.status === 401) throw new NotSaved(failureText("saved", response?.status));

  const copied = copiedCoverSchema.safeParse(response.ok ? await response.json().catch(() => null) : null);
  if (!copied.success) throw new NotSaved("Not saved. The cover couldn't be copied.");
  return copied.data.url;
}

/** Sends values to one of the page's form actions and returns its answer */
async function postAction(name: string, values: Record<string, string | null>): Promise<unknown> {
  const body = new FormData();
  for (const [field, value] of Object.entries(values)) body.set(field, value ?? "");

  const response = await fetch(`/admin/currently?/${name}`, { method: "POST", headers: { "x-sveltekit-action": "true" }, body }).catch(() => null);
  if (!response) throw new NotSaved(failureText("saved", undefined));

  const result = deserialize(await response.text());
  if (result.type !== "success") throw new NotSaved(failureText("saved", result.status));
  return result.data;
}

/** Puts content in a row, and returns what the row held before */
async function fillRow(row: CurrentlyRow, content: CurrentlyContent): Promise<CurrentlyContent> {
  const answer = await postAction("fill", { id: String(row.id), ...content });
  return filledRowSchema.parse(answer).before;
}

/**
 * Saves search results into Currently rows, and undoes that. It lasts as long as the page, so a save that finishes
 * after another row was opened can still be undone. A row can be undone back to what it held when the page opened, one
 * pick at a time, until it's changed in another way.
 */
export class RowPicks {
  readonly #picks = new SvelteMap<string, Pick[]>();
  readonly #notices = new SvelteMap<string, Notice>();
  /** The address of the cover each row is saving, or empty for an undo */
  readonly #saving = new SvelteMap<string, string>();

  #lastPick(row: CurrentlyRow | undefined): Pick | undefined {
    if (!row) return undefined;
    const pick = this.#picks.get(`row-${row.id}`)?.at(-1);
    return pick && isSameContent(pick.after, row) ? pick : undefined;
  }

  canUndo(row: CurrentlyRow | undefined): boolean {
    return this.#lastPick(row) !== undefined;
  }

  /** The address of the cover that's being saved in a row, empty during an undo and undefined when nothing is */
  savingCover(key: string): string | undefined {
    return this.#saving.get(key);
  }

  /** What to say above a row about its last pick */
  notice(key: string, row: CurrentlyRow | undefined): Notice | undefined {
    const notice = this.#notices.get(key);
    if (notice?.content && (!row || !isSameContent(notice.content, row))) return undefined;
    return notice;
  }

  /** Runs one save for a row at a time, and says whether it worked. A second one is ignored until the first ends */
  async #save(key: string, coverURL: string, save: () => Promise<void>): Promise<boolean> {
    if (this.#saving.has(key)) return false;

    this.#saving.set(key, coverURL);
    // Cleared first, so the same message twice in a row is announced twice
    this.#notices.delete(key);
    try {
      await save();
      return true;
    } catch (error) {
      this.#notices.set(key, { kind: "error", text: error instanceof NotSaved ? error.message : failureText("saved", 500) });
      return false;
    } finally {
      this.#saving.delete(key);
    }
  }

  /** Puts a result in a row. The cover is copied first, so a cover that can't be copied leaves the row as it was */
  pick(row: CurrentlyRow, source: CoverSource, result: CoverResult): Promise<boolean> {
    const key = `row-${row.id}`;
    return this.#save(key, result.coverURL, async () => {
      const after = pickedContent(source, result, await copyCover(result));
      const before = await fillRow(row, after);
      this.#picks.set(key, [...(this.#picks.get(key) ?? []), { before, after }]);
      this.#notices.set(key, { kind: "success", text: `${row.label} is now ${after.title}.`, content: after });
      await invalidateAll();
    });
  }

  /** Puts back what the row's last pick replaced */
  undo(row: CurrentlyRow): Promise<boolean> {
    const key = `row-${row.id}`;
    const pick = this.#lastPick(row);
    if (!pick) return Promise.resolve(false);

    return this.#save(key, "", async () => {
      await fillRow(row, pick.before);
      this.#picks.set(key, (this.#picks.get(key) ?? []).slice(0, -1));
      this.#notices.set(key, { kind: "success", text: `${row.label} is back to ${pick.before.title}.`, content: pick.before });
      await invalidateAll();
    });
  }

  /** Adds a row that holds a result, labelled after what was searched. Returns the new row's key, or null when it wasn't saved */
  async add(source: CoverSource, result: CoverResult): Promise<string | null> {
    let key: string | null = null;
    await this.#save(newRowKey, result.coverURL, async () => {
      const content = pickedContent(source, result, await copyCover(result));
      const answer = await postAction("add", { label: sourceTexts[source].label, shown: "on", ...content });
      key = `row-${addedRowSchema.parse(answer).id}`;
      await invalidateAll();
    });
    return key;
  }

  /** Says that a row was added. Call it once the row is open, so a screen reader hears it */
  announceAdded(key: string, label: string): void {
    this.#notices.set(key, { kind: "success", text: `${label} added.` });
  }
}
