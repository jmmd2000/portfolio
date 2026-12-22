import { describe, expect, it } from "vitest";
import { currentlyContentSchema } from "$lib/schemas/currentlyRow";
import { holdsResult, pickedContent } from "./rowContent";

const result = {
  title: "Fallout 4",
  subtitle: "Bethesda Game Studios · 2015",
  maker: "Bethesda Game Studios",
  pageURL: "https://store.steampowered.com/app/377160/",
  thumbnailURL: "https://example.com/small.jpg",
  coverURL: "https://example.com/cover.jpg",
};

describe("pickedContent", () => {
  it("cuts a long title and maker to what a row takes, so the row can always be saved", () => {
    const content = pickedContent("book", { ...result, title: "A".repeat(300), maker: `${"B".repeat(78)} and others` }, "https://assets.example.com/cover.jpg");

    expect(currentlyContentSchema.safeParse(content).success).toBe(true);
    expect(content.title).toHaveLength(80);
    expect(content.subtitle).toBe(`${"B".repeat(78)}…`);
  });

  it("clears the maker and link of the last thing when a result has none", () => {
    const content = pickedContent("game", { ...result, maker: null, pageURL: null }, "https://assets.example.com/cover.jpg");

    expect(content.subtitle).toBeNull();
    expect(content.url).toBeNull();
  });
});

describe("holdsResult", () => {
  it("tells one game's links from another's, whatever comes after the ID", () => {
    expect(holdsResult({ title: "Renamed", url: "https://store.steampowered.com/app/377160/Fallout_4/" }, result)).toBe(true);
    expect(holdsResult({ title: "Fallout 4", url: "https://store.steampowered.com/app/3771600/" }, result)).toBe(false);
  });

  it("goes by the title when the row has no link", () => {
    expect(holdsResult({ title: "Fallout 4", url: null }, result)).toBe(true);
    expect(holdsResult({ title: "Fallout 3", url: null }, result)).toBe(false);
  });
});
