import { and, eq, inArray, lt, notInArray } from "drizzle-orm";
import { db } from "$lib/server/db";
import { spotifyItems } from "$lib/server/db/schema";
import { reportServerError } from "$lib/server/errorReporting";
import { spotify } from "$lib/server/spotify";
import { spotifyURI, type SpotifyItem, type SpotifyLookup, type SpotifyReference } from "$lib/server/spotify/items";

type GetItem = (reference: SpotifyReference) => Promise<SpotifyItem | null>;

const dayMilliseconds = 24 * 60 * 60 * 1000;
const updateAfterMilliseconds = 30 * dayMilliseconds;
const deleteAfterMilliseconds = 60 * dayMilliseconds;

function getItemFromSpotify({ kind, id }: SpotifyReference): Promise<SpotifyItem | null> {
  return kind === "album" ? spotify.getAlbum(id) : spotify.getTrack(id);
}

/** Saves an item's details under the URI that was asked for, over any that are already there */
async function saveItem(uri: string, item: SpotifyItem): Promise<void> {
  const details = { ...item, fetchedAt: new Date() };
  await db
    .insert(spotifyItems)
    .values({ uri, ...details })
    .onConflictDoUpdate({ target: spotifyItems.uri, set: details });
}

/** Deletes details that no page has shown for 60 days, since showing them after 30 days updates them. Keeps the ones on this page */
async function deleteOldItems(urisOnPage: string[]): Promise<void> {
  const cutoff = new Date(Date.now() - deleteAfterMilliseconds);
  await db.delete(spotifyItems).where(and(lt(spotifyItems.fetchedAt, cutoff), notInArray(spotifyItems.uri, urisOnPage)));
}

async function askSpotify(reference: SpotifyReference, getItem: GetItem): Promise<SpotifyLookup> {
  try {
    const item = await getItem(reference);
    return item ? { status: "found", item } : { status: "unknown" };
  } catch (error) {
    console.error(`Couldn't get ${spotifyURI(reference)} from Spotify:`, error);
    return { status: "unreachable" };
  }
}

/** Asks Spotify for a saved item again. It never throws, because nothing waits for it and an unhandled rejection stops the server */
async function updateSavedItem(reference: SpotifyReference, getItem: GetItem): Promise<void> {
  const uri = spotifyURI(reference);
  try {
    const lookup = await askSpotify(reference, getItem);
    if (lookup.status === "found") await saveItem(uri, lookup.item);
    if (lookup.status === "unknown") {
      await db.delete(spotifyItems).where(eq(spotifyItems.uri, uri));
      console.warn(`Deleted ${uri}, which Spotify no longer has`);
    }
  } catch (error) {
    console.error(`Couldn't update ${uri}:`, error);
    reportServerError(error, { job: "spotify-update" });
  }
}

/**
 * Finds songs and albums, and gives what's known about each by its Spotify URI. Saved ones come from the database, and
 * any older than 30 days are updated in the background for the next view. The rest are fetched from Spotify and saved.
 * Nothing is saved for one that Spotify doesn't have or can't answer about, so the next call asks again. Tests pass a
 * fake `getItem`.
 */
export async function lookUpSpotifyItems(references: SpotifyReference[], getItem: GetItem = getItemFromSpotify): Promise<Map<string, SpotifyLookup>> {
  if (references.length === 0) return new Map();

  const referencesByURI = new Map(references.map(reference => [spotifyURI(reference), reference]));
  const uris = [...referencesByURI.keys()];
  const savedRows = await db.select().from(spotifyItems).where(inArray(spotifyItems.uri, uris));
  const savedByURI = new Map(savedRows.map(row => [row.uri, row]));
  const updateBefore = Date.now() - updateAfterMilliseconds;

  const lookups = new Map<string, SpotifyLookup>();
  const missing: SpotifyReference[] = [];
  for (const [uri, reference] of referencesByURI) {
    const saved = savedByURI.get(uri);
    if (!saved) {
      missing.push(reference);
      continue;
    }

    const { name, artists, albumName, releaseYear, coverURL, fetchedAt } = saved;
    lookups.set(uri, { status: "found", item: { name, artists, albumName, releaseYear, coverURL } });
    if (fetchedAt.getTime() < updateBefore) void updateSavedItem(reference, getItem);
  }

  const fetched = await Promise.all(missing.map(reference => fetchNewItem(reference, getItem)));
  missing.forEach((reference, index) => lookups.set(spotifyURI(reference), fetched[index]));
  if (fetched.some(lookup => lookup.status === "found")) await deleteOldItems(uris);

  return lookups;
}

async function fetchNewItem(reference: SpotifyReference, getItem: GetItem): Promise<SpotifyLookup> {
  const lookup = await askSpotify(reference, getItem);
  if (lookup.status === "found") await saveItem(spotifyURI(reference), lookup.item);
  return lookup;
}
