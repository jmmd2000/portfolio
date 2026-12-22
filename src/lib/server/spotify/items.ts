import { z } from "zod";
import type { MusicResult } from "$lib/schemas/musicSearch";
import { joinSubtitle, maxCoverResults, type CoverResult } from "$lib/server/covers/coverResult";

const idPattern = /^[0-9A-Za-z]{22}$/;
const httpsURL = z.url({ protocol: /^https$/ });

const imageSchema = z.object({ url: httpsURL, width: z.number().nullable() });

type SpotifyImage = z.infer<typeof imageSchema>;

const albumSearchSchema = z.object({
  albums: z.object({
    items: z.array(
      z.object({
        name: z.string().min(1),
        external_urls: z.object({ spotify: httpsURL }).optional(),
        release_date: z.string(),
        artists: z.array(z.object({ name: z.string() })),
        images: z.array(imageSchema),
      })
    ),
  }),
});

const albumSchema = z.object({
  name: z.string().min(1),
  release_date: z.string().regex(/^\d{4}/),
  artists: z.array(z.object({ name: z.string() })),
  images: z.array(imageSchema),
});

const trackSchema = z.object({
  name: z.string().min(1),
  artists: z.array(z.object({ name: z.string() })),
  album: albumSchema.pick({ name: true, release_date: true, images: true }),
});

const spotifyID = z.string().regex(idPattern);

const musicSearchAnswerSchema = z.object({
  albums: z.object({ items: z.array(albumSchema.extend({ id: spotifyID })) }),
  tracks: z.object({ items: z.array(trackSchema.extend({ id: spotifyID })) }),
});

/** What a tag in an article can point at, in the words Spotify's links and URIs use. A track is a song */
export type SpotifyKind = "album" | "track";

export interface SpotifyReference {
  kind: SpotifyKind;
  id: string;
}

/** A song's or an album's details from Spotify, as its card in an article shows them */
export interface SpotifyItem {
  name: string;
  artists: string[];
  /** The album a song is on, or null for an album */
  albumName: string | null;
  releaseYear: number;
  /** The 300px cover, or null when there isn't one */
  coverURL: string | null;
}

/** What's known about a song or album in an article: its details, that Spotify doesn't have it, or that Spotify couldn't be asked */
export type SpotifyLookup = { status: "found"; item: SpotifyItem } | { status: "unknown" } | { status: "unreachable" };

const linkPattern = /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|track)\/([0-9A-Za-z]{22})(?:[/?#].*)?$/;

/** The largest image, and the smallest one that's at least 300px wide. Null when there are no images */
function pickCovers(images: SpotifyImage[]): { largest: SpotifyImage; thumbnail: SpotifyImage } | null {
  const largestFirst = images.toSorted((first, second) => (second.width ?? 0) - (first.width ?? 0));
  const largest = largestFirst[0];
  if (!largest) return null;

  const thumbnail = largestFirst.findLast(image => (image.width ?? 0) >= 300) ?? largest;
  return { largest, thumbnail };
}

/** The albums in a Spotify search that have a cover: the 300px cover as the thumbnail, the largest as the cover, and the album's Spotify page */
export function parseAlbums(body: unknown): CoverResult[] {
  const results: CoverResult[] = [];
  for (const album of albumSearchSchema.parse(body).albums.items) {
    const covers = pickCovers(album.images);
    if (!covers) continue;

    const artists = album.artists.map(artist => artist.name).join(", ");
    results.push({
      title: album.name,
      subtitle: joinSubtitle(artists, album.release_date.slice(0, 4)),
      maker: artists || null,
      pageURL: album.external_urls?.spotify ?? null,
      thumbnailURL: covers.thumbnail.url,
      coverURL: covers.largest.url,
    });
  }
  return results.slice(0, maxCoverResults);
}

/** One album from Spotify's album endpoint. Throws when the answer isn't an album */
export function parseAlbum(body: unknown): SpotifyItem {
  const album = albumSchema.parse(body);
  return {
    name: album.name,
    artists: album.artists.map(artist => artist.name),
    albumName: null,
    releaseYear: Number(album.release_date.slice(0, 4)),
    coverURL: pickCovers(album.images)?.thumbnail.url ?? null,
  };
}

/** One song from Spotify's track endpoint, with its album's year and cover. Throws when the answer isn't a song */
export function parseTrack(body: unknown): SpotifyItem {
  const track = trackSchema.parse(body);
  return {
    name: track.name,
    artists: track.artists.map(artist => artist.name),
    albumName: track.album.name,
    releaseYear: Number(track.album.release_date.slice(0, 4)),
    coverURL: pickCovers(track.album.images)?.thumbnail.url ?? null,
  };
}

/** Whether two results read the same in a list, such as two releases of one album in the same year */
function looksTheSame(first: MusicResult, second: MusicResult): boolean {
  if (first.kind !== second.kind || first.name !== second.name) return false;
  if (first.artists.join(", ") !== second.artists.join(", ")) return false;
  return first.kind === "album" ? first.releaseYear === second.releaseYear : first.albumName === second.albumName;
}

/** The songs, then the albums, in a Spotify search. One that reads the same as an earlier one is left out */
export function parseMusicSearch(body: unknown): MusicResult[] {
  const { tracks, albums } = musicSearchAnswerSchema.parse(body);
  const songResults = tracks.items.map((track): MusicResult => ({ kind: "track", id: track.id, ...parseTrack(track) }));
  const albumResults = albums.items.map((album): MusicResult => ({ kind: "album", id: album.id, ...parseAlbum(album) }));

  const results: MusicResult[] = [];
  for (const result of [...songResults, ...albumResults]) {
    if (!results.some(earlier => looksTheSame(earlier, result))) results.push(result);
  }
  return results;
}

/**
 * The song or album in a tag's value, which can be the ID itself or a Spotify link. Anything after the ID in a link,
 * such as a share code, is ignored. Null when the value is neither, or links to the other kind.
 */
export function parseSpotifyReference(kind: SpotifyKind, value: string): SpotifyReference | null {
  const trimmed = value.trim();
  if (idPattern.test(trimmed)) return { kind, id: trimmed };

  const link = linkPattern.exec(trimmed);
  if (!link || link[1] !== kind) return null;
  return { kind, id: link[2] };
}

/** Spotify's own name for a song or album, such as "spotify:track:4fbvXwMTXPWaFyaMWUm9CR" */
export function spotifyURI({ kind, id }: SpotifyReference): string {
  return `spotify:${kind}:${id}`;
}
