import "dotenv/config";
import { z } from "zod";

const environmentSchema = z
  .object({
    DATABASE_URL: z.url(),
    DATABASE_URL_MIGRATE: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    R2_ENDPOINT: z.url(),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET: z.string().min(1),
    /** The bucket's public address, with no slash at the end */
    ASSETS_URL: z.url().transform(url => url.replace(/\/+$/, "")),
    SPOTIFY_CLIENT_ID: z.string().min(1),
    SPOTIFY_CLIENT_SECRET: z.string().min(1),
    SPOTIFY_REFRESH_TOKEN: z.string().min(1),
    /** A Steam Web API key. Without it and STEAM_ID, the admin doesn't list the games last played */
    STEAM_API_KEY: z
      .union([z.literal(""), z.string().regex(/^[0-9A-F]{32}$/i, "must be the 32 character key from steamcommunity.com/dev/apikey")])
      .optional()
      .transform(value => value || undefined),
    /** The 64-bit Steam ID of the account the key belongs to */
    STEAM_ID: z
      .union([z.literal(""), z.string().regex(/^7656\d{13}$/, "must be the 17 digit Steam ID that starts 7656")])
      .optional()
      .transform(value => value || undefined),
  })
  .refine(values => values.STEAM_API_KEY !== undefined || values.STEAM_ID === undefined, { path: ["STEAM_API_KEY"], message: "must be set when STEAM_ID is" })
  .refine(values => values.STEAM_ID !== undefined || values.STEAM_API_KEY === undefined, { path: ["STEAM_ID"], message: "must be set when STEAM_API_KEY is" });

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  console.error("Invalid environment variables:", z.flattenError(parsedEnvironment.error).fieldErrors);
  throw new Error("Invalid environment variables. Check .env against .env.example.");
}

/** Environment variables, validated once when this module loads. */
export const env = parsedEnvironment.data;
