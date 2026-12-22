import { describe, expect, it } from "vitest";
import { rowSource } from "./rowSource";

describe("rowSource", () => {
  it("goes by the label until a source is saved, and then by what's saved", () => {
    expect(rowSource({ label: " Playing ", source: null })).toBe("game");
    expect(rowSource({ label: "Playing", source: "album" })).toBe("album");
  });

  it("gives null for a label it doesn't know", () => {
    expect(rowSource({ label: "Cooking", source: null })).toBeNull();
    expect(rowSource({ label: "constructor", source: null })).toBeNull();
  });
});
