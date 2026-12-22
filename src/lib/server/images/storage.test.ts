import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const environment = vi.hoisted(() => ({
  env: { R2_ENDPOINT: "", R2_ACCESS_KEY_ID: "test", R2_SECRET_ACCESS_KEY: "test", R2_BUCKET: "test", ASSETS_URL: "https://assets.example.com" },
}));
vi.mock("$lib/server/env", () => environment);

/** Takes every request and never answers it */
let silentStorage: Server;

beforeAll(async () => {
  silentStorage = createServer(() => {});
  await new Promise<void>(resolve => silentStorage.listen(0, "127.0.0.1", resolve));
  const { port } = silentStorage.address() as AddressInfo;
  environment.env.R2_ENDPOINT = `http://127.0.0.1:${port}`;
});

afterAll(() => {
  silentStorage.closeAllConnections();
  silentStorage.close();
});

describe("storage that never answers", () => {
  it("gives up on listing, uploading and deleting", async () => {
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => realTimeout(50));
    const { deleteImage, listImages, uploadImage } = await import("./storage");

    await expect(listImages()).rejects.toThrow("aborted");
    await expect(uploadImage("cat.png", new Uint8Array(8), "image/png")).rejects.toThrow("aborted");
    await expect(deleteImage("cat.png")).rejects.toThrow("aborted");
  });
});
