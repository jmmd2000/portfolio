import { imageSize } from "image-size";
import type { ImageSize } from "$lib/images/resize";
import { env } from "$lib/server/env";

const requestMilliseconds = 1500;
/** Enough of the file to reach the size, which can come after a photo's details */
const bytesToRead = 131_072;
/** Wider than an article's text, so a picture this wide fills it */
const fullWidth = 1600;

/** Sizes read so far. An upload never changes at its address, so a size is read once */
const knownSizes = new Map<string, ImageSize>();

/** Whether an SVG says how wide it is. One that doesn't fills the width it's given */
function hasOwnWidth(bytes: Uint8Array): boolean {
  return /<svg[^>]*\swidth=["'][\d.]+(px)?["']/i.test(new TextDecoder().decode(bytes));
}

/** The size a browser shows an image at, from the start of its file. Null when the bytes don't show one */
export function readImageSize(bytes: Uint8Array): ImageSize | null {
  try {
    const { width, height, type, orientation = 1 } = imageSize(bytes);
    if (type === "svg" && !hasOwnWidth(bytes)) return { width: fullWidth, height: Math.round((height * fullWidth) / width) };

    // Orientations 5 to 8 are photos stored on their side, which the browser turns upright
    return orientation >= 5 ? { width: height, height: width } : { width, height };
  } catch {
    return null;
  }
}

async function fetchImageSize(url: string): Promise<ImageSize | null> {
  try {
    const response = await fetch(url, { headers: { range: `bytes=0-${bytesToRead - 1}` }, signal: AbortSignal.timeout(requestMilliseconds) });
    return response.ok ? readImageSize(new Uint8Array(await response.arrayBuffer())) : null;
  } catch (error) {
    console.error(`Couldn't read the size of ${url}:`, error);
    return null;
  }
}

/**
 * Finds the sizes of uploaded images by their addresses, so a page can hold their space. An image from another site, or
 * one whose size can't be read, is left out. A size that couldn't be read is tried again on the next call.
 */
export async function lookUpImageSizes(urls: string[]): Promise<Map<string, ImageSize>> {
  const uploadedURLs = [...new Set(urls)].filter(url => url.startsWith(`${env.ASSETS_URL}/`));

  await Promise.all(
    uploadedURLs.map(async url => {
      if (knownSizes.has(url)) return;
      const size = await fetchImageSize(url);
      if (size) knownSizes.set(url, size);
    })
  );

  const sizes = new Map<string, ImageSize>();
  for (const url of uploadedURLs) {
    const size = knownSizes.get(url);
    if (size) sizes.set(url, size);
  }
  return sizes;
}
