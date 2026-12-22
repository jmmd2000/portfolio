import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("$lib/server/env", () => ({
  env: { R2_ENDPOINT: "https://storage.example.com", R2_ACCESS_KEY_ID: "test", R2_SECRET_ACCESS_KEY: "test", R2_BUCKET: "test", ASSETS_URL: "https://assets.example.com" },
}));

const { getSmallPicture, pictureSrcset, smallPictureURL } = await import("./smallPictures");

async function pngBytes(width: number, height: number): Promise<Uint8Array<ArrayBuffer>> {
  const image = sharp({ create: { width, height, channels: 3, background: "red" } }).png();
  return new Uint8Array(await image.toBuffer());
}

function answering(body: BodyInit, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(body, { status }));
}

async function sizeOf(picture: Uint8Array | null): Promise<{ width?: number; height?: number }> {
  if (!picture) throw new Error("No picture was made");
  const { width, height } = await sharp(picture).metadata();
  return { width, height };
}

describe("addresses", () => {
  it("point an uploaded picture at its smaller copies", () => {
    const url = "https://assets.example.com/sand-1a2b3c4d.webp";

    expect(smallPictureURL(url, "cover")).toBe("/api/pictures/cover/sand-1a2b3c4d.webp");
    expect(pictureSrcset(url)).toContain(`${url} 1600w`);
  });

  it("leave a picture on another site, or in a folder, alone", () => {
    for (const url of ["https://i.scdn.co/image/ab67", "https://assets.example.com.evil.com/a.webp", "https://assets.example.com/folder/a.webp"]) {
      expect(smallPictureURL(url, "cover")).toBe(url);
      expect(pictureSrcset(url)).toBeUndefined();
    }
  });
});

describe("a smaller copy", () => {
  it("keeps the picture's shape, and fits a tall cover by its height", async () => {
    expect(await sizeOf(await getSmallPicture("wide.png", "640", answering(await pngBytes(1600, 1000))))).toEqual({ width: 640, height: 400 });
    expect(await sizeOf(await getSmallPicture("tall.png", "cover", answering(await pngBytes(600, 900))))).toEqual({ width: 379, height: 568 });
  });

  it("is never larger than the original", async () => {
    expect(await sizeOf(await getSmallPicture("tiny.png", "640", answering(await pngBytes(100, 50))))).toEqual({ width: 100, height: 50 });
  });

  it("is made once, even when two visitors ask at the same time", async () => {
    const storage = answering(await pngBytes(1600, 1000));

    await Promise.all([getSmallPicture("once.png", "640", storage), getSmallPicture("once.png", "640", storage)]);
    await getSmallPicture("once.png", "640", storage);

    expect(storage).toHaveBeenCalledTimes(1);
  });

  it("is left out for an SVG", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1000"></svg>';

    expect(await getSmallPicture("logo.svg", "640", answering(svg))).toBeNull();
  });

  it("is tried again after the storage fails", async () => {
    await expect(getSmallPicture("later.png", "640", answering("", 503))).rejects.toThrow("503");

    expect(await getSmallPicture("later.png", "640", answering(await pngBytes(1600, 1000)))).not.toBeNull();
  });
});
