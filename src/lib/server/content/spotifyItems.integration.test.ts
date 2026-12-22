import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "$lib/server/db";
import { spotifyItems } from "$lib/server/db/schema";
import { testEnvironment } from "$lib/server/db/testEnvironment";
import { wipeDatabase } from "$lib/server/db/wipe";
import { spotifyURI, type SpotifyItem, type SpotifyReference } from "$lib/server/spotify/items";
import { lookUpSpotifyItems } from "./spotifyItems";

const albumReference: SpotifyReference = { kind: "album", id: "7EJ0OT5ZqybXxcYRa6mccM" };
const albumURI = spotifyURI(albumReference);
const album: SpotifyItem = {
  name: "For Emma, Forever Ago",
  artists: ["Bon Iver"],
  albumName: null,
  releaseYear: 2008,
  coverURL: "https://i.scdn.co/image/300",
};

const trackReference: SpotifyReference = { kind: "track", id: "4fbvXwMTXPWaFyaMWUm9CR" };
const trackURI = spotifyURI(trackReference);
const track: SpotifyItem = { ...album, name: "Holocene", albumName: "Bon Iver, Bon Iver", releaseYear: 2011 };

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function saveAged(uri: string, item: SpotifyItem, days: number): Promise<void> {
  await db.insert(spotifyItems).values({ uri, ...item, fetchedAt: daysAgo(days) });
}

async function savedRow(uri: string): Promise<typeof spotifyItems.$inferSelect | undefined> {
  const [row] = await db.select().from(spotifyItems).where(eq(spotifyItems.uri, uri));
  return row;
}

beforeEach(async () => {
  vi.restoreAllMocks();
  await wipeDatabase(testEnvironment.DATABASE_URL_TEST);
});

describe("lookUpSpotifyItems", () => {
  it("fetches a new song and album once each, and uses the saved copies after that", async () => {
    const getItem = vi.fn(async ({ kind }: SpotifyReference) => (kind === "album" ? album : track));
    const expected = new Map([
      [albumURI, { status: "found", item: album }],
      [trackURI, { status: "found", item: track }],
    ]);

    expect(await lookUpSpotifyItems([albumReference, trackReference], getItem)).toEqual(expected);
    expect(await lookUpSpotifyItems([albumReference, trackReference], getItem)).toEqual(expected);
    expect(getItem).toHaveBeenCalledTimes(2);
  });

  it("asks once for an album that appears twice", async () => {
    const getItem = vi.fn(async () => album);

    await lookUpSpotifyItems([albumReference, { ...albumReference }], getItem);

    expect(getItem).toHaveBeenCalledTimes(1);
  });

  it("copes with two first views of an album at the same time", async () => {
    // Neither answer comes until both views are waiting on Spotify, so both go on to save the album
    const { promise: bothAsked, resolve: answer } = Promise.withResolvers<void>();
    let requests = 0;
    const getItem = vi.fn(async () => {
      requests += 1;
      if (requests === 2) answer();
      await bothAsked;
      return album;
    });

    await Promise.all([lookUpSpotifyItems([albumReference], getItem), lookUpSpotifyItems([albumReference], getItem)]);

    expect(getItem).toHaveBeenCalledTimes(2);
    expect(await db.select().from(spotifyItems)).toHaveLength(1);
  });

  it("saves nothing for an album Spotify doesn't know, and asks again next time", async () => {
    const getItem = vi.fn(async () => null);

    const lookups = await lookUpSpotifyItems([albumReference], getItem);
    await lookUpSpotifyItems([albumReference], getItem);

    expect(lookups.get(albumURI)).toEqual({ status: "unknown" });
    expect(getItem).toHaveBeenCalledTimes(2);
    expect(await db.select().from(spotifyItems)).toEqual([]);
  });

  it("saves nothing when Spotify fails, and the next look-up can still find the album", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const getItem = vi.fn<() => Promise<SpotifyItem>>().mockRejectedValueOnce(new Error("Spotify answered 503")).mockResolvedValueOnce(album);

    const failed = await lookUpSpotifyItems([albumReference], getItem);
    const found = await lookUpSpotifyItems([albumReference], getItem);

    expect(failed.get(albumURI)).toEqual({ status: "unreachable" });
    expect(found.get(albumURI)).toEqual({ status: "found", item: album });
  });

  it("gives every item its own answer when only some can be found", async () => {
    const getItem = vi.fn(async ({ kind }: SpotifyReference) => (kind === "album" ? album : null));

    const lookups = await lookUpSpotifyItems([albumReference, trackReference], getItem);

    expect(lookups.get(albumURI)?.status).toBe("found");
    expect(lookups.get(trackURI)?.status).toBe("unknown");
  });

  it("does nothing when there are no songs or albums", async () => {
    const getItem = vi.fn(async () => album);

    expect(await lookUpSpotifyItems([], getItem)).toEqual(new Map());
    expect(getItem).not.toHaveBeenCalled();
  });

  describe("saved details", () => {
    it("aren't asked for again within 30 days", async () => {
      await saveAged(trackURI, track, 29);
      const getItem = vi.fn(async () => track);

      await lookUpSpotifyItems([trackReference], getItem);

      expect(getItem).not.toHaveBeenCalled();
    });

    it("show at once after 30 days, and are updated once without holding up the page", async () => {
      await saveAged(trackURI, track, 31);
      const { promise: spotifyAnswer, resolve: answer } = Promise.withResolvers<SpotifyItem>();
      const getItem = vi.fn(() => spotifyAnswer);

      const lookups = await lookUpSpotifyItems([trackReference], getItem);
      expect(lookups.get(trackURI)).toEqual({ status: "found", item: track });

      answer({ ...track, name: "Holocene (Remastered)" });
      await vi.waitFor(async () => expect((await savedRow(trackURI))?.name).toBe("Holocene (Remastered)"));

      await lookUpSpotifyItems([trackReference], getItem);
      expect(getItem).toHaveBeenCalledTimes(1);
    });

    it("stay as they are when Spotify can't be reached, and the next view tries again", async () => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      await saveAged(trackURI, track, 31);
      const getItem = vi.fn(async () => {
        throw new Error("Spotify answered 503");
      });

      await lookUpSpotifyItems([trackReference], getItem);
      await vi.waitFor(() => expect(logged).toHaveBeenCalledTimes(1));
      const lookups = await lookUpSpotifyItems([trackReference], getItem);

      expect(lookups.get(trackURI)).toEqual({ status: "found", item: track });
      expect(getItem).toHaveBeenCalledTimes(2);
    });

    it("are deleted when Spotify no longer has the song", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      await saveAged(trackURI, track, 31);
      const getItem = vi.fn(async () => null);

      await lookUpSpotifyItems([trackReference], getItem);
      await vi.waitFor(async () => expect(await savedRow(trackURI)).toBeUndefined());

      expect((await lookUpSpotifyItems([trackReference], getItem)).get(trackURI)).toEqual({ status: "unknown" });
    });

    it("are deleted after 60 days without a view when new ones are saved", async () => {
      await saveAged("spotify:album:oldAndNotShown00000000", album, 61);
      await saveAged("spotify:album:newerAndNotShown000000", album, 59);

      await lookUpSpotifyItems([trackReference], async () => track);

      expect(await savedRow("spotify:album:oldAndNotShown00000000")).toBeUndefined();
      expect(await savedRow("spotify:album:newerAndNotShown000000")).toBeDefined();
    });

    it("are kept after 60 days when the page being viewed shows them and Spotify can't be reached", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      await saveAged(albumURI, album, 61);
      const getItem = vi.fn(async ({ kind }: SpotifyReference) => {
        if (kind === "album") throw new Error("Spotify answered 503");
        return track;
      });

      await lookUpSpotifyItems([albumReference, trackReference], getItem);

      expect(await savedRow(trackURI)).toBeDefined();
      expect(await savedRow(albumURI)).toBeDefined();
    });
  });
});
