import { describe, expect, it } from "vitest";
import { commaList } from "./commaList";

describe("commaList", () => {
  it("makes one item per comma, trimmed, with empty items dropped", () => {
    expect(commaList("tag", 20).parse(" Node.js, , Svelte,")).toEqual(["Node.js", "Svelte"]);
  });

  it("refuses an item over the limit", () => {
    expect(commaList("tag", 5).safeParse("Go, TypeScript").success).toBe(false);
  });
});
