import { describe, expect, it } from "vitest";
import { formatDraftTime } from "./articleDraft";

describe("formatDraftTime", () => {
  it("shows Irish summer time, an hour ahead of UTC", () => {
    const time = formatDraftTime(new Date("2026-07-01T13:05:00Z"));

    expect(time).toContain("14:05");
    expect(time).toContain("1 July");
  });
});
