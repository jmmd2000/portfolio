import type { CoverSource } from "$lib/schemas/coverSearch";

interface SourceText {
  /** What the choice of searches calls it */
  name: string;
  /** The search box's own text */
  placeholder: string;
  /** Who answers the search */
  service: string;
  /** The label a new row gets */
  label: string;
}

export const sourceTexts: Record<CoverSource, SourceText> = {
  album: { name: "Spotify", placeholder: "Search Spotify", service: "Spotify", label: "Listening" },
  game: { name: "Steam", placeholder: "Search Steam", service: "Steam", label: "Playing" },
  show: { name: "TV shows", placeholder: "Search TV shows", service: "TVmaze", label: "Watching" },
  book: { name: "Books", placeholder: "Search books", service: "Open Library", label: "Reading" },
};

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
