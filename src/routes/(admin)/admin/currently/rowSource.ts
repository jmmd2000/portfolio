import type { CoverSource } from "$lib/schemas/coverSearch";

/** The services a row can search, with the name each one goes by in the admin */
export const sourceNames: Record<CoverSource, string> = { album: "Spotify", game: "Steam", show: "TV shows", book: "Books" };

/** The label a new row gets from what it searches */
export const sourceLabels: Record<CoverSource, string> = { album: "Listening", game: "Playing", show: "Watching", book: "Reading" };

const sourcesByLabel = new Map<string, CoverSource>([
  ["listening", "album"],
  ["playing", "game"],
  ["watching", "show"],
  ["reading", "book"],
]);

/** What a row searches: what's saved for it, or else what its label says. Null when neither does */
export function rowSource(row: { label: string; source: CoverSource | null }): CoverSource | null {
  return row.source ?? sourcesByLabel.get(row.label.trim().toLowerCase()) ?? null;
}
