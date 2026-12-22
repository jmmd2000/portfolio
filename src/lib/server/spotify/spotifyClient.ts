import type { MusicResult } from "$lib/schemas/musicSearch";
import { coverRequestMilliseconds, maxCoverResults, type CoverResult } from "$lib/server/covers/coverResult";
import { createAccessToken, type AccessToken } from "./accessToken";
import { parseAlbum, parseAlbums, parseMusicSearch, parseTrack, type SpotifyItem } from "./items";
import { parseNowPlaying, type NowPlaying } from "./nowPlaying";

export interface SpotifyClientOptions {
  clientID: string;
  clientSecret: string;
  refreshToken: string;
  /** Tests pass a fake */
  fetch?: typeof fetch;
  accountsURL?: string;
  apiURL?: string;
}

export interface SpotifyClient {
  /** What's playing, or null when nothing is or Spotify fails. One answer is shared by every caller for 30 seconds */
  getNowPlaying(): Promise<NowPlaying | null>;
  /** Albums matching the words, for the admin's cover search. Throws when Spotify fails, so the admin can be told */
  searchAlbums(query: string): Promise<CoverResult[]>;
  /** Up to five songs and five albums matching the words, for the article editor. Throws when Spotify fails */
  searchMusic(query: string): Promise<MusicResult[]>;
  /** One album by its ID, or null when Spotify has no album with that ID. Throws when Spotify fails */
  getAlbum(id: string): Promise<SpotifyItem | null>;
  /** One song by its ID, or null when Spotify has no song with that ID. Throws when Spotify fails */
  getTrack(id: string): Promise<SpotifyItem | null>;
}

const answerLifetimeMilliseconds = 30_000;
const timeoutMilliseconds = 1_500;
const maxResultsOfEachKind = 5;

interface CachedAnswer {
  answer: Promise<NowPlaying | null>;
  askedAt: number;
}

/**
 * A Spotify client for the signed-in account's currently playing track, and for looking up songs and albums. Only the
 * playing track uses the account's sign-in. The lookups use a token for the app itself, so they still work when the
 * sign-in has expired. It keeps each now playing answer for 30 seconds, failures included, so a slow or failing Spotify holds up
 * at most one page load every 30 seconds. Each answer takes at most 1.5 seconds.
 */
export function createSpotifyClient(options: SpotifyClientOptions): SpotifyClient {
  const { clientID, clientSecret, refreshToken } = options;
  const fetchFunction = options.fetch ?? fetch;
  const accountsURL = options.accountsURL ?? "https://accounts.spotify.com";
  const apiURL = options.apiURL ?? "https://api.spotify.com";

  const tokenOptions = { clientID, clientSecret, accountsURL, fetch: fetchFunction };
  const signInToken = createAccessToken({ ...tokenOptions, grant: { grant_type: "refresh_token", refresh_token: refreshToken }, job: "spotify-token" });
  const appToken = createAccessToken({ ...tokenOptions, grant: { grant_type: "client_credentials" }, job: "spotify-app-token" });

  let cachedAnswer: CachedAnswer | null = null;

  /** Asks Spotify's API for a path, and drops the access token when Spotify rejects it */
  async function askAPI(path: string, token: AccessToken, signal: AbortSignal): Promise<Response> {
    const response = await fetchFunction(`${apiURL}${path}`, { headers: { Authorization: `Bearer ${await token.get(signal)}` }, signal });
    if (response.status === 401) {
      token.drop();
      throw new Error("Spotify rejected the access token");
    }
    return response;
  }

  async function askWhatsPlaying(): Promise<NowPlaying | null> {
    try {
      const response = await askAPI("/v1/me/player/currently-playing", signInToken, AbortSignal.timeout(timeoutMilliseconds));
      if (response.status === 204) return null;
      if (!response.ok) throw new Error(`Spotify answered ${response.status}`);

      return parseNowPlaying(await response.json());
    } catch (error) {
      console.error("Couldn't get what's playing on Spotify:", error);
      return null;
    }
  }

  /** Spotify's answer about one song or album, or null when it has none with that ID */
  async function getByID(collection: "albums" | "tracks", id: string): Promise<unknown> {
    const response = await askAPI(`/v1/${collection}/${encodeURIComponent(id)}`, appToken, AbortSignal.timeout(timeoutMilliseconds));
    // Spotify answers 400 for a well-formed ID it can't decode, such as one that's too large, and 404 for one it doesn't know
    if (response.status === 400 || response.status === 404) return null;
    if (!response.ok) throw new Error(`Spotify answered ${response.status}`);

    return response.json();
  }

  return {
    getNowPlaying() {
      const now = Date.now();
      if (cachedAnswer && now - cachedAnswer.askedAt < answerLifetimeMilliseconds) return cachedAnswer.answer;

      // The answer is cached while Spotify is still being asked, so visitors arriving together share one request
      cachedAnswer = { answer: askWhatsPlaying(), askedAt: now };
      return cachedAnswer.answer;
    },

    async searchAlbums(query) {
      const parameters = new URLSearchParams({ q: query, type: "album", limit: String(maxCoverResults) });
      const response = await askAPI(`/v1/search?${parameters}`, appToken, AbortSignal.timeout(coverRequestMilliseconds));
      if (!response.ok) throw new Error(`Spotify answered ${response.status}`);

      return parseAlbums(await response.json());
    },

    async searchMusic(query) {
      const parameters = new URLSearchParams({ q: query, type: "album,track", limit: String(maxResultsOfEachKind) });
      const response = await askAPI(`/v1/search?${parameters}`, appToken, AbortSignal.timeout(coverRequestMilliseconds));
      if (!response.ok) throw new Error(`Spotify answered ${response.status}`);

      return parseMusicSearch(await response.json());
    },

    async getAlbum(id) {
      const body = await getByID("albums", id);
      return body === null ? null : parseAlbum(body);
    },

    async getTrack(id) {
      const body = await getByID("tracks", id);
      return body === null ? null : parseTrack(body);
    },
  };
}
