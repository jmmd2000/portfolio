import type { CoverResults, CoverSource } from "$lib/schemas/coverSearch";
import { maxRowText, type CurrentlyContent } from "$lib/schemas/currentlyRow";

type CoverResult = CoverResults[number];

/** Cuts a long title or list of artists to what a row takes */
export function fitRowText(text: string): string {
  const trimmed = text.trim();
  return trimmed.length <= maxRowText ? trimmed : `${trimmed.slice(0, maxRowText - 1).trimEnd()}…`;
}

/** What a row holds once a result is picked for it. `imageURL` is the site's own copy of the cover */
export function pickedContent(source: CoverSource, result: CoverResult, imageURL: string): CurrentlyContent {
  return {
    title: fitRowText(result.title),
    subtitle: result.maker === null ? null : fitRowText(result.maker),
    url: result.pageURL,
    imageURL,
    source,
  };
}

export function isSameContent(first: CurrentlyContent, second: CurrentlyContent): boolean {
  return first.title === second.title && first.subtitle === second.subtitle && first.url === second.url && first.imageURL === second.imageURL && first.source === second.source;
}

/** A link without what can differ between two links to one thing. Steam's can end with the game's name */
function plainLink(url: string): string {
  const steamPage = /^https:\/\/store\.steampowered\.com\/app\/\d+/.exec(url);
  return steamPage?.[0] ?? url;
}

/** Whether a row already holds a search result, going by its link, or by its title when it has no link */
export function holdsResult(row: { title: string; url: string | null }, result: CoverResult): boolean {
  if (row.url === null || result.pageURL === null) return row.title === result.title;
  return plainLink(row.url) === plainLink(result.pageURL);
}
