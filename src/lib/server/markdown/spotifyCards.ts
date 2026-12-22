import { joinSubtitle } from "$lib/server/covers/coverResult";
import { parseSpotifyReference, spotifyURI, type SpotifyItem, type SpotifyKind, type SpotifyLookup, type SpotifyReference } from "$lib/server/spotify/items";
import { escapeHTML } from "./highlightCode";

/**
 * A song or album tag, with whatever else is written on it or inside it. marked keeps everything up to the next blank
 * line in one block of HTML, so a tag can have other text beside it and this can't match a whole block.
 */
const spotifyTagPattern = /<div\s[^>]*data-spotify-(album|track)="([^"]*)"[^>]*>[\s\S]*?<\/div>/g;

/** What the editor's notes call each kind */
const kindNames: Record<SpotifyKind, string> = { album: "album", track: "song" };

/** The songs and albums in a block of HTML, leaving out any tag whose value isn't an ID or link of its kind */
export function spotifyReferencesIn(html: string): SpotifyReference[] {
  const references = [...html.matchAll(spotifyTagPattern)].map(match => parseSpotifyReference(match[1] as SpotifyKind, match[2]));
  return references.filter(reference => reference !== null);
}

function cardCover(item: SpotifyItem | null): string {
  const image = item?.coverURL ? `<img src="${escapeHTML(item.coverURL)}" alt="">` : "";
  return `<span class="album-card-cover">${image}</span>`;
}

function cardDetails(name: string, meta: string): string {
  return `<span class="album-card-name">${escapeHTML(name)}</span><span class="album-card-meta">${escapeHTML(meta)}</span>`;
}

function albumCard(id: string, album: SpotifyItem | null): string {
  const details = album ? cardDetails(album.name, joinSubtitle(album.artists.join(", "), album.releaseYear) ?? "") : "";

  return (
    `<a class="album-card" href="https://open.spotify.com/album/${id}">` +
    cardCover(album) +
    `<span class="album-card-text">${details}<span class="album-card-listen">Listen on Spotify</span></span>` +
    "</a>"
  );
}

function songCard(id: string, song: SpotifyItem | null): string {
  // The no-break space keeps the dot off the start of a line
  const details = song ? cardDetails(song.name, `${song.artists.join(", ")}\u00a0· ${song.albumName}`) : "";

  return (
    `<a class="album-card song-card" href="https://open.spotify.com/track/${id}">` +
    cardCover(song) +
    `<span class="album-card-text">${details}</span>` +
    `<span class="album-card-listen">Spotify</span>` +
    "</a>"
  );
}

function spotifyProblem(message: string, value: string): string {
  return `<p class="album-problem"><strong>${message}</strong><code>${escapeHTML(value)}</code>Readers won't see this.</p>`;
}

/**
 * Replaces each song and album tag in a block of HTML with its card. A tag with a bad value, or one that Spotify
 * doesn't have, becomes a note when `showProblems` is true and nothing when it's false. One with no answer gets a card
 * with only its link.
 */
export function replaceSpotifyTags(html: string, lookups: Map<string, SpotifyLookup>, showProblems: boolean): string {
  return html.replaceAll(spotifyTagPattern, (_tag, kind: SpotifyKind, value: string) => {
    const reference = parseSpotifyReference(kind, value);
    if (reference === null) return showProblems ? spotifyProblem(`That isn't a Spotify ${kindNames[kind]} link or ID.`, value) : "";

    const lookup = lookups.get(spotifyURI(reference));
    if (lookup?.status === "unknown") return showProblems ? spotifyProblem(`Spotify has no ${kindNames[kind]} with that ID.`, value) : "";

    const item = lookup?.status === "found" ? lookup.item : null;
    return kind === "album" ? albumCard(reference.id, item) : songCard(reference.id, item);
  });
}
