import { describe, expect, it } from "vitest";
import { parseAlbum, parseAlbums, parseMusicSearch, parseSpotifyReference, parseTrack } from "./items";

function images(...widths: number[]) {
  return widths.map(width => ({ url: `https://i.scdn.co/image/${width}`, width, height: width }));
}

describe("parseAlbums", () => {
  it("uses the 300px cover as the thumbnail and the largest as the cover, with every artist, the year and the page", () => {
    const [album] = parseAlbums({
      albums: {
        items: [
          {
            name: "Collab",
            external_urls: { spotify: "https://open.spotify.com/album/1" },
            release_date: "2011-06-21",
            artists: [{ name: "Bon Iver" }, { name: "Volcano Choir" }],
            images: images(64, 640, 300),
          },
        ],
      },
    });

    expect(album).toEqual({
      title: "Collab",
      subtitle: "Bon Iver, Volcano Choir · 2011",
      maker: "Bon Iver, Volcano Choir",
      pageURL: "https://open.spotify.com/album/1",
      thumbnailURL: "https://i.scdn.co/image/300",
      coverURL: "https://i.scdn.co/image/640",
    });
  });

  it("leaves out an album with no cover", () => {
    expect(parseAlbums({ albums: { items: [{ name: "Bare", release_date: "2011", artists: [], images: [] }] } })).toEqual([]);
  });
});

describe("parseAlbum", () => {
  const album = {
    name: "For Emma, Forever Ago",
    release_date: "2008-02-19",
    artists: [{ name: "Bon Iver" }],
    images: images(640, 300, 64),
  };

  it("keeps the name, every artist, the year and the 300px cover", () => {
    expect(parseAlbum(album)).toEqual({
      name: "For Emma, Forever Ago",
      artists: ["Bon Iver"],
      albumName: null,
      releaseYear: 2008,
      coverURL: "https://i.scdn.co/image/300",
    });
  });

  it("reads a release date that's only a year", () => {
    expect(parseAlbum({ ...album, release_date: "1981" }).releaseYear).toBe(1981);
  });

  it("gives no cover for an album without images", () => {
    expect(parseAlbum({ ...album, images: [] }).coverURL).toBeNull();
  });

  it("throws for an answer that isn't an album", () => {
    expect(() => parseAlbum({ error: { status: 500 } })).toThrow();
  });
});

describe("parseTrack", () => {
  it("keeps the name, every artist, and the album's name, year and 300px cover", () => {
    const track = {
      name: "Holocene",
      artists: [{ name: "Bon Iver" }, { name: "S. Carey" }],
      album: { name: "Bon Iver, Bon Iver", release_date: "2011-06-21", images: images(640, 300, 64) },
    };

    expect(parseTrack(track)).toEqual({
      name: "Holocene",
      artists: ["Bon Iver", "S. Carey"],
      albumName: "Bon Iver, Bon Iver",
      releaseYear: 2011,
      coverURL: "https://i.scdn.co/image/300",
    });
  });
});

describe("parseMusicSearch", () => {
  const song = {
    id: "4fbvXwMTXPWaFyaMWUm9CR",
    name: "Cobra",
    artists: [{ name: "Geese" }],
    album: { name: "Getting Killed", release_date: "2025-09-26", images: images(640, 300, 64) },
  };
  const album = {
    id: "0eeXb23yMW6EaIgm63xxPC",
    name: "Getting Killed",
    release_date: "2025-09-26",
    artists: [{ name: "Geese" }],
    images: images(640, 300, 64),
  };

  function answer(songs: unknown[], albums: unknown[]) {
    return { tracks: { items: songs }, albums: { items: albums } };
  }

  it("gives the songs then the albums, each with its kind, ID and details", () => {
    expect(parseMusicSearch(answer([song], [album]))).toEqual([
      { kind: "track", id: song.id, name: "Cobra", artists: ["Geese"], albumName: "Getting Killed", releaseYear: 2025, coverURL: "https://i.scdn.co/image/300" },
      { kind: "album", id: album.id, name: "Getting Killed", artists: ["Geese"], albumName: null, releaseYear: 2025, coverURL: "https://i.scdn.co/image/300" },
    ]);
  });

  it("keeps the first of two songs with the same name, artists and album, and of two albums with the same name, artists and year", () => {
    const sameSong = { ...song, id: "5Qv2Nby1xTr9pQyjkrc94J", album: { ...song.album, release_date: "2026-01-01" } };
    const sameAlbum = { ...album, id: "5vkqYmiPBYLaalcmjujWxK", release_date: "2025-12-01" };

    const results = parseMusicSearch(answer([song, sameSong], [album, sameAlbum]));

    expect(results.map(result => result.id)).toEqual([song.id, album.id]);
  });

  it("keeps a song on another album, an album from another year, and one by other artists", () => {
    const onSingle = { ...song, id: "5Qv2Nby1xTr9pQyjkrc94J", album: { ...song.album, name: "Cobra" } };
    const cover = { ...song, id: "0YJ9FWWHn9EfnN0lHwbzvV", artists: [{ name: "Geese" }, { name: "Goose" }] };
    const reissue = { ...album, id: "5vkqYmiPBYLaalcmjujWxK", release_date: "2035" };

    expect(parseMusicSearch(answer([song, onSingle, cover], [album, reissue]))).toHaveLength(5);
  });

  it("throws for an answer that isn't a search", () => {
    expect(() => parseMusicSearch({ error: { status: 500 } })).toThrow();
  });
});

describe("parseSpotifyReference", () => {
  const id = "7EJ0OT5ZqybXxcYRa6mccM";

  it.each([
    ["a bare ID", id],
    ["an ID with spaces round it", `  ${id} `],
    ["a link", `https://open.spotify.com/album/${id}`],
    ["a share link", `https://open.spotify.com/album/${id}?si=8c1f2e0a9b6d4c37`],
    ["a link with a language part", `https://open.spotify.com/intl-de/album/${id}`],
    ["a link without https://", `open.spotify.com/album/${id}`],
  ])("reads the ID from %s", (_, value) => {
    expect(parseSpotifyReference("album", value)).toEqual({ kind: "album", id });
  });

  it.each([
    ["an empty value", ""],
    ["the placeholder", "ID"],
    ["an ID that's one letter short", id.slice(1)],
    ["an ID with a symbol in it", `${id.slice(1)}-`],
    ["another site's link", `https://example.com/album/${id}`],
    ["a link with more after the ID", `https://open.spotify.com/album/${id}extra`],
  ])("gives null for %s", (_, value) => {
    expect(parseSpotifyReference("album", value)).toBeNull();
  });

  it("only reads a link of the kind that was asked for", () => {
    const albumLink = `https://open.spotify.com/album/${id}`;
    const trackLink = `https://open.spotify.com/track/${id}`;

    expect(parseSpotifyReference("track", trackLink)).toEqual({ kind: "track", id });
    expect(parseSpotifyReference("track", albumLink)).toBeNull();
    expect(parseSpotifyReference("album", trackLink)).toBeNull();
  });
});
