import { afterEach, describe, expect, it, vi } from "vitest";
import { lookUpImageSizes, readImageSize } from "./imageSizes";

vi.mock("$lib/server/env", () => ({ env: { ASSETS_URL: "https://assets.example.com" } }));

/** The first bytes of a GIF, up to and including its size */
function gifStart(width: number, height: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(13);
  bytes.set(new TextEncoder().encode("GIF89a"));
  const view = new DataView(bytes.buffer);
  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  return bytes;
}

/** The first bytes of a JPEG whose photo details say which way up it is, up to and including its size */
function jpegStart(width: number, height: number, orientation: number): Uint8Array {
  const word = (value: number) => [value >> 8, value & 0xff];
  const tiff = [0x4d, 0x4d, ...word(42), 0, 0, 0, 8, ...word(1), ...word(0x0112), ...word(3), 0, 0, 0, 1, ...word(orientation), 0, 0, 0, 0, 0, 0];
  const exif = [...new TextEncoder().encode("Exif"), 0, 0, ...tiff];
  const frame = [8, ...word(height), ...word(width), 1, 1, 0x11, 0];
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, ...word(exif.length + 2), ...exif, 0xff, 0xc0, ...word(frame.length + 2), ...frame, 0xff, 0xd9]);
}

const svg = (attributes: string) => new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" ${attributes}></svg>`);

describe("readImageSize", () => {
  it("reads the size from the start of a file", () => {
    expect(readImageSize(gifStart(768, 432))).toEqual({ width: 768, height: 432 });
  });

  it("turns the size of a photo stored on its side", () => {
    expect(readImageSize(jpegStart(400, 300, 1))).toEqual({ width: 400, height: 300 });
    expect(readImageSize(jpegStart(400, 300, 6))).toEqual({ width: 300, height: 400 });
  });

  it("keeps an SVG's own size, and gives one without a width the full width in its shape", () => {
    expect(readImageSize(svg('width="100" height="50" viewBox="0 0 24 12"'))).toEqual({ width: 100, height: 50 });
    expect(readImageSize(svg('viewBox="0 0 24 12"'))).toEqual({ width: 1600, height: 800 });
  });

  it("gives nothing for a file that isn't an image", () => {
    expect(readImageSize(new TextEncoder().encode("<html>Not found</html>"))).toBeNull();
  });
});

describe("lookUpImageSizes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads each uploaded image once and never asks another site", async () => {
    const fetchMock = vi.fn(async () => new Response(gifStart(768, 432)));
    vi.stubGlobal("fetch", fetchMock);
    const url = "https://assets.example.com/sand.gif";

    await lookUpImageSizes([url, url, "https://assets.example.com.evil.com/cat.gif"]);
    const sizes = await lookUpImageSizes([url]);

    expect(sizes).toEqual(new Map([[url, { width: 768, height: 432 }]]));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("leaves out an image that can't be reached, and tries it again next time", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const url = "https://assets.example.com/later.gif";
    vi.stubGlobal("fetch", async () => Promise.reject(new Error("No connection")));
    expect(await lookUpImageSizes([url])).toEqual(new Map());

    vi.stubGlobal("fetch", async () => new Response(gifStart(10, 20)));
    expect(await lookUpImageSizes([url])).toEqual(new Map([[url, { width: 10, height: 20 }]]));
  });
});
