import { z } from "zod";

const draftSchema = z.object({
  title: z.string(),
  /** Missing from a draft kept before 1.13.0 */
  slug: z.string().optional(),
  summary: z.string(),
  body: z.string(),
  savedAt: z.coerce.date(),
});

/** The article text the editor keeps in the browser until it's saved */
export type ArticleDraft = Required<z.infer<typeof draftSchema>>;

export type DraftText = Pick<ArticleDraft, "title" | "slug" | "summary" | "body">;

const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "long", timeZone: "Europe/Dublin" });

function storageKey(articleID: number): string {
  return `article-draft-${articleID}`;
}

/** The article's kept draft, or null when there's none, it can't be read, or the browser blocks storage. A draft with no slug gets the saved one */
export function readDraft(articleID: number, savedSlug: string): ArticleDraft | null {
  try {
    const stored = localStorage.getItem(storageKey(articleID));
    if (stored === null) return null;

    const result = draftSchema.safeParse(JSON.parse(stored));
    return result.success ? { ...result.data, slug: result.data.slug ?? savedSlug } : null;
  } catch {
    return null;
  }
}

/** Keeps the draft. Does nothing when the browser blocks storage or it's full */
export function writeDraft(articleID: number, draft: ArticleDraft): void {
  try {
    localStorage.setItem(storageKey(articleID), JSON.stringify(draft));
  } catch {
    // Without storage the editor still works, it just can't keep a draft
  }
}

export function clearDraft(articleID: number): void {
  try {
    localStorage.removeItem(storageKey(articleID));
  } catch {
    // Nothing was kept if storage is blocked
  }
}

export function hasSameText(first: DraftText, second: DraftText): boolean {
  return first.title === second.title && first.slug === second.slug && first.summary === second.summary && first.body === second.body;
}

/** When the draft was kept, in Irish time, like "14:05 on 13 October" */
export function formatDraftTime(date: Date): string {
  const parts = timeFormat.formatToParts(date);
  const partValue = (type: string) => parts.find(part => part.type === type)?.value;
  return `${partValue("hour")}:${partValue("minute")} on ${partValue("day")} ${partValue("month")}`;
}
