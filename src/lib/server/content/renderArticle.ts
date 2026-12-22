import { lookUpImageSizes } from "$lib/server/images/imageSizes";
import { renderMarkdown } from "$lib/server/markdown/renderMarkdown";
import { lookUpSpotifyItems } from "./spotifyItems";

/**
 * Turns an article's markdown into HTML, with its songs, its albums and the sizes of its uploaded images looked up.
 * `showProblems` is for the editor: it adds a note where a song or album tag can't be shown, which the public page
 * leaves out.
 */
export function renderArticle(markdown: string, options: { showProblems?: boolean } = {}): Promise<string> {
  return renderMarkdown(markdown, { lookUpSpotifyItems, lookUpImageSizes, showProblems: options.showProblems });
}
