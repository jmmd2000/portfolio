import { describe, expect, it } from "vitest";
import { playedLabel } from "./playedLabel";

describe("playedLabel", () => {
  const now = new Date("2026-12-22T12:00:00Z");

  it.each([
    ["2026-12-22T00:10:00Z", "Today"],
    ["2026-12-21T23:50:00Z", "Yesterday"],
    ["2026-12-16T12:00:00Z", "Wednesday"],
    ["2026-12-15T12:00:00Z", "15 December"],
    ["2025-12-22T12:00:00Z", "22 December 2025"],
  ])("labels %s as %s", (playedAt, label) => {
    expect(playedLabel(new Date(playedAt), now)).toBe(label);
  });

  it("uses the Irish day in summer time, and counts whole days when the clocks change", () => {
    // 00:30 on 1 July in Ireland
    expect(playedLabel(new Date("2026-06-30T23:30:00Z"), new Date("2026-07-01T12:00:00Z"))).toBe("Today");
    // The clocks went forward at 01:00 on 29 March 2026
    expect(playedLabel(new Date("2026-03-28T23:30:00Z"), new Date("2026-03-29T22:30:00Z"))).toBe("Yesterday");
  });
});
