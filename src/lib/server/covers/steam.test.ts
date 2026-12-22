import { inspect } from "node:util";
import { describe, expect, it, vi } from "vitest";
import { getLastPlayedGames, parsePlayedGames, parseSteamGames, searchSteamGames } from "./steam";

const steamKey = "0123456789ABCDEF0123456789ABCDEF";

vi.mock("$lib/server/env", () => ({ env: { STEAM_API_KEY: "0123456789ABCDEF0123456789ABCDEF", STEAM_ID: "76561190000000000" } }));

function foundGame(id: number, windows = true) {
  return { type: "app", id, name: `Game ${id}`, tiny_image: "https://shared.akamai.steamstatic.com/small.jpg", platforms: { windows, mac: false, linux: false } };
}

function storeItem(id: number, details: Record<string, unknown> = {}) {
  return {
    item_type: 0,
    id,
    success: 1,
    visible: true,
    name: `Game ${id}`,
    appid: id,
    type: 0,
    basic_info: { publishers: [{ name: "Publisher" }], developers: [{ name: "Studio" }] },
    release: { steam_release_date: 1447131600 },
    assets: { asset_url_format: `steam/apps/${id}/\${FILENAME}?t=1786648137`, library_capsule: "library_600x900.jpg" },
    ...details,
  };
}

function storeItems(items: unknown[]) {
  return { response: { store_items: items } };
}

function requestedIDs(url: string): number[] {
  const request: { ids: { appid: number }[] } = JSON.parse(new URL(url).searchParams.get("input_json") ?? "");
  return request.ids.map(({ appid }) => appid);
}

describe("parseSteamGames", () => {
  it("gives each game its developers, year, store page and library cover", () => {
    const item = storeItem(377160, {
      name: "Fallout 4",
      basic_info: { developers: [{ name: "Bethesda Game Studios" }, { name: "Iron Galaxy" }] },
      assets: { asset_url_format: "steam/apps/377160/${FILENAME}?t=1786648137", library_capsule: "10055aef/library_capsule.jpg" },
    });

    const coverURL = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/377160/10055aef/library_capsule.jpg?t=1786648137";
    expect(parseSteamGames(storeItems([item])).get(377160)).toEqual({
      title: "Fallout 4",
      subtitle: "Bethesda Game Studios, Iron Galaxy · 2015",
      maker: "Bethesda Game Studios, Iron Galaxy",
      pageURL: "https://store.steampowered.com/app/377160/",
      thumbnailURL: coverURL,
      coverURL,
    });
  });

  it("leaves out an add-on, a game with no cover and an item Steam can't show", () => {
    const noCover = storeItem(2, { assets: { asset_url_format: "steam/apps/2/${FILENAME}" } });
    const hidden = { item_type: 0, id: 0, success: 15, visible: false, appid: 0 };

    expect(parseSteamGames(storeItems([storeItem(1, { type: 4 }), noCover, hidden])).size).toBe(0);
  });

  it("keeps a game with no developer or release date", () => {
    const game = parseSteamGames(storeItems([storeItem(1, { basic_info: undefined, release: {} })])).get(1);

    expect(game?.maker).toBeNull();
    expect(game?.subtitle).toBeNull();
  });
});

describe("searchSteamGames", () => {
  it("keeps the order of the search, drops games that aren't for Windows and stops at five", async () => {
    const answers = async (input: string | URL | Request): Promise<Response> => {
      const url = String(input);
      if (url.includes("storesearch")) return Response.json({ total: 8, items: [foundGame(1, false), ...[8, 7, 6, 5, 4, 3].map(id => foundGame(id))] });
      return Response.json(
        storeItems(
          requestedIDs(url)
            .toSorted()
            .map(id => storeItem(id))
        )
      );
    };

    const games = await searchSteamGames("Game", answers);

    expect(games.map(game => game.title)).toEqual(["Game 8", "Game 7", "Game 6", "Game 5", "Game 4"]);
  });

  it("asks for no details when nothing is found", async () => {
    const answers = vi.fn(async () => Response.json({ total: 0, items: [] }));

    expect(await searchSteamGames("zzzz", answers)).toEqual([]);
    expect(answers).toHaveBeenCalledTimes(1);
  });
});

describe("parsePlayedGames", () => {
  it("puts the last played game first and leaves out games that were never played", () => {
    const games = parsePlayedGames({
      response: {
        game_count: 3,
        games: [
          { appid: 1, playtime_forever: 10, rtime_last_played: 1_700_000_000 },
          { appid: 2, playtime_forever: 0, rtime_last_played: 0 },
          { appid: 3, playtime_forever: 90, rtime_last_played: 1_790_000_000 },
        ],
      },
    });

    expect(games.map(game => game.appID)).toEqual([3, 1]);
  });

  it("gives nothing for a private account, or when Steam sends no dates", () => {
    expect(parsePlayedGames({ response: {} })).toEqual([]);
    expect(parsePlayedGames({ response: { game_count: 1, games: [{ appid: 1, playtime_forever: 10 }] } })).toEqual([]);
  });
});

describe("getLastPlayedGames", () => {
  it("shows the day each game was played in place of its maker and year", async () => {
    const answers = async (input: string | URL | Request): Promise<Response> => {
      const url = String(input);
      if (url.includes("GetOwnedGames")) return Response.json({ response: { games: [{ appid: 4, rtime_last_played: Date.parse("2026-12-03T20:00:00Z") / 1000 }] } });
      return Response.json(storeItems(requestedIDs(url).map(id => storeItem(id))));
    };

    const [game] = await getLastPlayedGames(new Date("2026-12-22T12:00:00Z"), answers);

    expect(game.subtitle).toBe("3 December");
    expect(game.maker).toBe("Studio");
  });

  it.each([
    ["fetch fails with the address in its error", async (input: string | URL | Request) => Promise.reject(new Error(`Failed to fetch ${String(input)}`))],
    ["Steam refuses the key", async () => new Response("Forbidden", { status: 403 })],
    ["Steam sends a page in place of JSON", async (input: string | URL | Request) => new Response(`<a href="${String(input)}">`)],
  ])("never puts the key in the error when %s", async (_, answers) => {
    const error = await getLastPlayedGames(new Date(), answers).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(Error);
    expect(inspect(error)).not.toContain(steamKey);
  });
});
