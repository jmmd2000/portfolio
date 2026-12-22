import { z } from "zod";
import { env } from "$lib/server/env";
import { coverRequestHeaders, coverRequestMilliseconds, joinSubtitle, maxCoverResults, type CoverResult } from "./coverResult";
import { playedLabel } from "./playedLabel";

const assetsURL = "https://shared.akamai.steamstatic.com/store_item_assets";

/** Some games have no cover, so more are asked for than are shown */
const requestedPlayedGames = 10;

const storeSearchSchema = z.object({
  items: z.array(
    z.object({
      id: z.number().int().positive(),
      platforms: z.object({ windows: z.boolean() }),
    })
  ),
});

/** What Steam calls a game, as opposed to an add-on, a demo or a tool */
const gameType = 0;

const storeItemsSchema = z.object({
  response: z.object({
    store_items: z
      .array(
        z.object({
          // 0 for an item Steam can't show
          appid: z.number().int().min(0),
          name: z.string().optional(),
          type: z.number().int().optional(),
          basic_info: z.object({ developers: z.array(z.object({ name: z.string() })).optional() }).optional(),
          release: z.object({ steam_release_date: z.number().int().optional() }).optional(),
          assets: z.object({ asset_url_format: z.string().optional(), library_capsule: z.string().optional() }).optional(),
        })
      )
      .optional(),
  }),
});

const ownedGamesSchema = z.object({
  response: z.object({
    games: z.array(z.object({ appid: z.number().int().positive(), rtime_last_played: z.number().int().min(0).default(0) })).optional(),
  }),
});

export interface PlayedGame {
  appID: number;
  playedAt: Date;
}

/** The IDs of the Windows games in a Steam store search, best match first */
export function parseSteamSearch(body: unknown): number[] {
  return storeSearchSchema
    .parse(body)
    .items.filter(item => item.platforms.windows)
    .map(item => item.id);
}

/** The games in Steam's store details that have a library cover, by app ID, with their developers, year and store page */
export function parseSteamGames(body: unknown): Map<number, CoverResult> {
  const games = new Map<number, CoverResult>();
  for (const item of storeItemsSchema.parse(body).response.store_items ?? []) {
    const { asset_url_format: addressFormat, library_capsule: coverFile } = item.assets ?? {};
    if (!item.appid || !item.name || item.type !== gameType || !addressFormat || !coverFile) continue;

    const developers = (item.basic_info?.developers ?? []).map(developer => developer.name).join(", ");
    const releasedAt = item.release?.steam_release_date;
    const coverURL = `${assetsURL}/${addressFormat.replace("${FILENAME}", coverFile)}`;
    games.set(item.appid, {
      title: item.name,
      subtitle: joinSubtitle(developers, releasedAt ? new Date(releasedAt * 1000).getUTCFullYear() : null),
      maker: developers || null,
      pageURL: `https://store.steampowered.com/app/${item.appid}/`,
      thumbnailURL: coverURL,
      coverURL,
    });
  }
  return games;
}

/** The games in Steam's list that have been played, last played first */
export function parsePlayedGames(body: unknown): PlayedGame[] {
  const games = ownedGamesSchema.parse(body).response.games ?? [];
  return games
    .filter(game => game.rtime_last_played > 0)
    .toSorted((first, second) => second.rtime_last_played - first.rtime_last_played)
    .map(game => ({ appID: game.appid, playedAt: new Date(game.rtime_last_played * 1000) }));
}

/** Steam's store details for some games, by app ID. A game with no library cover is left out, as is an add-on */
async function getSteamGames(appIDs: number[], fetchFunction: typeof fetch): Promise<Map<number, CoverResult>> {
  if (appIDs.length === 0) return new Map();

  const request = {
    ids: appIDs.map(appID => ({ appid: appID })),
    context: { language: "english", country_code: "IE" },
    data_request: { include_assets: true, include_release: true, include_basic_info: true },
  };
  const url = `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?${new URLSearchParams({ input_json: JSON.stringify(request) })}`;
  const response = await fetchFunction(url, { headers: coverRequestHeaders, signal: AbortSignal.timeout(coverRequestMilliseconds) });
  if (!response.ok) throw new Error(`Steam's store details answered ${response.status}`);

  return parseSteamGames(await response.json());
}

/** Searches the Steam store for PC games. Throws when Steam fails or answers in an unexpected shape */
export async function searchSteamGames(query: string, fetchFunction: typeof fetch = fetch): Promise<CoverResult[]> {
  const url = `https://store.steampowered.com/api/storesearch/?${new URLSearchParams({ term: query, l: "english", cc: "IE" })}`;
  const response = await fetchFunction(url, { headers: coverRequestHeaders, signal: AbortSignal.timeout(coverRequestMilliseconds) });
  if (!response.ok) throw new Error(`Steam answered ${response.status}`);

  const appIDs = parseSteamSearch(await response.json());
  const games = await getSteamGames(appIDs, fetchFunction);
  return appIDs.flatMap(appID => games.get(appID) ?? []).slice(0, maxCoverResults);
}

/** Whether the site has the key and ID that Steam needs to say what was played */
export function hasSteamAccount(): boolean {
  return env.STEAM_API_KEY !== undefined && env.STEAM_ID !== undefined;
}

/**
 * The games the account last played, each with the day it was played in place of its maker and year. Empty when Steam
 * sends no games, as it does for a private account, or no dates. Throws when Steam fails.
 */
export async function getLastPlayedGames(now: Date, fetchFunction: typeof fetch = fetch): Promise<CoverResult[]> {
  const playedGames = (await getPlayedGames(fetchFunction)).slice(0, requestedPlayedGames);
  const games = await getSteamGames(
    playedGames.map(game => game.appID),
    fetchFunction
  );

  const results: CoverResult[] = [];
  for (const { appID, playedAt } of playedGames) {
    const game = games.get(appID);
    if (game) results.push({ ...game, subtitle: playedLabel(playedAt, now) });
  }
  return results.slice(0, maxCoverResults);
}

/** Every error here has a fixed message. The key is in the address, and an error from fetch can hold the address */
async function getPlayedGames(fetchFunction: typeof fetch): Promise<PlayedGame[]> {
  if (!env.STEAM_API_KEY || !env.STEAM_ID) throw new Error("STEAM_API_KEY and STEAM_ID aren't set");

  const parameters = new URLSearchParams({ key: env.STEAM_API_KEY, steamid: env.STEAM_ID, include_appinfo: "0", include_played_free_games: "1", format: "json" });
  let response: Response;
  try {
    response = await fetchFunction(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?${parameters}`, {
      headers: coverRequestHeaders,
      signal: AbortSignal.timeout(coverRequestMilliseconds),
    });
  } catch {
    throw new Error("Steam didn't answer when asked for the games that were played");
  }
  if (!response.ok) throw new Error(`Steam answered ${response.status} for the games that were played`);

  return parsePlayedGames(await response.json().catch(() => null));
}
