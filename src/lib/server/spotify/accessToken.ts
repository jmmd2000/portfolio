import { z } from "zod";
import { reportServerError } from "$lib/server/errorReporting";

const tokenMarginMilliseconds = 60_000;
/** What Spotify answers when the refresh token or the app's own credentials no longer work. Trying again doesn't fix these */
const refusedStatuses = [400, 401, 403];

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token: z.string().min(1).optional(),
});

interface AccessTokenOptions {
  clientID: string;
  clientSecret: string;
  accountsURL: string;
  fetch: typeof fetch;
  /** What the token is asked for with: the account's refresh token, or only the app's own ID and secret */
  grant: { grant_type: "refresh_token"; refresh_token: string } | { grant_type: "client_credentials" };
  /** The job a refusal is reported under in GlitchTip */
  job: string;
}

export interface AccessToken {
  /** The token's value, asked for again when there isn't one or it's about to expire. Throws when Spotify gives none */
  get(signal: AbortSignal): Promise<string>;
  /** Forgets the value, so the next `get` asks for a new one */
  drop(): void;
}

/**
 * An access token for Spotify's API, kept until a minute before it expires. A refusal is reported to GlitchTip once,
 * until Spotify gives a token again.
 */
export function createAccessToken(options: AccessTokenOptions): AccessToken {
  const credentials = Buffer.from(`${options.clientID}:${options.clientSecret}`).toString("base64");

  let grant = options.grant;
  let saved: { value: string; expiresAt: number } | null = null;
  let refusalReported = false;

  function reportRefusal(error: Error): void {
    if (refusalReported) return;
    refusalReported = true;
    reportServerError(error, { job: options.job });
  }

  return {
    async get(signal) {
      if (saved && Date.now() < saved.expiresAt - tokenMarginMilliseconds) return saved.value;

      const response = await options.fetch(`${options.accountsURL}/api/token`, {
        method: "POST",
        headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(grant),
        signal,
      });
      if (!response.ok) {
        const error = new Error(`Spotify gave no access token (${response.status})`);
        if (refusedStatuses.includes(response.status)) reportRefusal(error);
        throw error;
      }

      const tokens = tokenResponseSchema.parse(await response.json());
      saved = { value: tokens.access_token, expiresAt: Date.now() + tokens.expires_in * 1000 };
      refusalReported = false;
      // Spotify can hand out a new refresh token, and the old one may then stop working
      if (tokens.refresh_token) grant = { grant_type: "refresh_token", refresh_token: tokens.refresh_token };

      return saved.value;
    },

    drop() {
      saved = null;
    },
  };
}
