import { error, json } from "@sveltejs/kit";
import { musicSearchSchema } from "$lib/schemas/musicSearch";
import { requireAdmin } from "$lib/server/auth/requireAdmin";
import { spotify } from "$lib/server/spotify";
import type { RequestHandler } from "./$types";

/** Up to five songs and five albums on Spotify matching `query` */
export const GET: RequestHandler = async ({ url, locals }) => {
  requireAdmin(locals);

  const search = musicSearchSchema.safeParse({ query: url.searchParams.get("query") });
  if (!search.success) error(400, "Send some words to search for");

  try {
    return json(await spotify.searchMusic(search.data.query));
  } catch (cause) {
    console.error("The music search failed:", cause);
    error(502, "Spotify couldn't be reached");
  }
};
