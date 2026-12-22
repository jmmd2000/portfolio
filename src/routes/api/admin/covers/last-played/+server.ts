import { error, json } from "@sveltejs/kit";
import type { LastPlayed } from "$lib/schemas/coverSearch";
import { requireAdmin } from "$lib/server/auth/requireAdmin";
import { getLastPlayedGames, hasSteamAccount } from "$lib/server/covers/steam";
import type { RequestHandler } from "./$types";

/** Up to five games last played on Steam, and whether the site has a Steam account to ask about */
export const GET: RequestHandler = async ({ locals }) => {
  requireAdmin(locals);

  if (!hasSteamAccount()) return json({ hasAccount: false, games: [] } satisfies LastPlayed);

  try {
    return json({ hasAccount: true, games: await getLastPlayedGames(new Date()) } satisfies LastPlayed);
  } catch (cause) {
    console.error("Listing the games last played failed:", cause);
    error(502, "Steam couldn't be reached");
  }
};
