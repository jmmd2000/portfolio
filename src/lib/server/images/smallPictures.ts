import sharp from "sharp";
import { env } from "$lib/server/env";
import { imageURL } from "./storage";

/** A cover fits its space on Home on a sharp screen. The numbers are widths, for a project's picture */
const pictureSizes = {
  cover: { width: 568, height: 568 },
  "640": { width: 640 },
  "960": { width: 960 },
  "1280": { width: 1280 },
};

export type PictureSize = keyof typeof pictureSizes;

const srcsetSizes = ["640", "960", "1280"] as const;
/** The uploader makes pictures up to this wide */
const fullWidth = 1600;

const requestMilliseconds = 10_000;
const quality = 80;
/** Enough for every size of 75 pictures. The oldest is dropped first */
const maxKept = 300;

/** Pictures made so far, by size and name. An upload never changes at its address, so each one is made once */
const kept = new Map<string, Promise<Uint8Array<ArrayBuffer> | null>>();

export function isPictureSize(value: string): value is PictureSize {
  return Object.hasOwn(pictureSizes, value);
}

/** The name at the end of an uploaded picture's address. Null for a picture on another site */
function uploadedName(url: string): string | null {
  const start = `${env.ASSETS_URL}/`;
  if (!url.startsWith(start)) return null;

  const name = url.slice(start.length);
  return /^[\w.%-]+$/.test(name) ? name : null;
}

/** The address of a smaller copy of an uploaded picture. A picture on another site keeps its own address */
export function smallPictureURL(url: string, size: PictureSize): string {
  const name = uploadedName(url);
  return name === null ? url : `/api/pictures/${size}/${name}`;
}

/** The sizes of an uploaded picture for an img's srcset, the full one included. Undefined for a picture on another site */
export function pictureSrcset(url: string): string | undefined {
  if (uploadedName(url) === null) return undefined;

  const smaller = srcsetSizes.map(size => `${smallPictureURL(url, size)} ${size}w`);
  return [...smaller, `${url} ${fullWidth}w`].join(", ");
}

/** Makes a WebP that fits the size and keeps the picture's shape. Never larger than the original. Null for an SVG or an animation */
async function shrink(original: ArrayBuffer, size: PictureSize): Promise<Uint8Array<ArrayBuffer> | null> {
  const picture = sharp(original);
  const { format, pages = 1 } = await picture.metadata();
  if (format === "svg" || pages > 1) return null;

  const small = await picture
    .autoOrient()
    .resize({ ...pictureSizes[size], fit: "inside", withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
  return new Uint8Array(small);
}

async function makeSmallPicture(name: string, size: PictureSize, fetchFunction: typeof fetch): Promise<Uint8Array<ArrayBuffer> | null> {
  const response = await fetchFunction(imageURL(name), { signal: AbortSignal.timeout(requestMilliseconds) });
  if (!response.ok) throw new Error(`The image storage answered ${response.status} for ${name}`);

  return shrink(await response.arrayBuffer(), size);
}

/**
 * A smaller copy of an uploaded picture, made the first time it's asked for and then kept in memory. Null when the
 * picture can't have one. Throws when the picture can't be read, and tries again on the next call.
 */
export async function getSmallPicture(name: string, size: PictureSize, fetchFunction: typeof fetch = fetch): Promise<Uint8Array<ArrayBuffer> | null> {
  const key = `${size}/${name}`;
  const existing = kept.get(key);
  if (existing) return existing;

  const making = makeSmallPicture(name, size, fetchFunction);
  kept.set(key, making);
  const [oldest] = kept.keys();
  if (kept.size > maxKept) kept.delete(oldest);

  try {
    return await making;
  } catch (error) {
    kept.delete(key);
    throw error;
  }
}
