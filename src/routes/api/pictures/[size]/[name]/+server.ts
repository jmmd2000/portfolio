import { error, redirect } from "@sveltejs/kit";
import { getSmallPicture, isPictureSize } from "$lib/server/images/smallPictures";
import { imageURL } from "$lib/server/images/storage";
import type { RequestHandler } from "./$types";

/** A smaller copy of an uploaded picture. Sends the browser to the full picture when there's no smaller one */
export const GET: RequestHandler = async ({ params }) => {
  if (!isPictureSize(params.size)) error(404, "No picture size with that name");

  const picture = await getSmallPicture(params.name, params.size).catch(cause => {
    console.error(`Couldn't make a smaller copy of ${params.name}:`, cause);
    return null;
  });
  if (!picture) redirect(302, imageURL(params.name));

  return new Response(picture, { headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable" } });
};
