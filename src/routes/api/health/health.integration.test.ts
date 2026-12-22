import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "$lib/server/db";
import { GET } from "./+server";

function askForHealth() {
  return GET({} as Parameters<typeof GET>[0]);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the health check", () => {
  it("answers 200 while the database can be reached", async () => {
    expect((await askForHealth()).status).toBe(200);
  });

  it("answers 503 when the database can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db, "execute").mockRejectedValue(new Error("connect ECONNREFUSED"));

    const response = await askForHealth();

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "unhealthy" });
  });
});
