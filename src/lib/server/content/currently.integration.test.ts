import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "$lib/server/db";
import { currently } from "$lib/server/db/schema";
import { seedDatabase } from "$lib/server/db/seed";
import { testEnvironment } from "$lib/server/db/testEnvironment";
import { wipeDatabase } from "$lib/server/db/wipe";
import { createCurrentlyRow, fillCurrentlyRow, getCurrentlyRows, getShownCurrentlyRows } from "./currently";

beforeEach(async () => {
  await wipeDatabase(testEnvironment.DATABASE_URL_TEST);
  await seedDatabase(testEnvironment.DATABASE_URL_TEST);
});

async function shownTitles(): Promise<string[]> {
  return (await getShownCurrentlyRows()).map(row => row.title);
}

describe("getShownCurrentlyRows", () => {
  it("returns only the first four shown rows", async () => {
    await createCurrentlyRow({ label: "Building", title: "This site", subtitle: null, url: null, imageURL: null, source: null, shown: true });

    expect(await shownTitles()).toEqual(["Bon Iver, Bon Iver", "Fallout 4", "Breaking Bad", "To Kill a Mockingbird"]);
  });

  it("fills a hidden row's place from the rows after it", async () => {
    await createCurrentlyRow({ label: "Building", title: "This site", subtitle: null, url: null, imageURL: null, source: null, shown: true });
    await db.update(currently).set({ shown: false }).where(eq(currently.title, "Bon Iver, Bon Iver"));

    expect(await shownTitles()).toEqual(["Fallout 4", "Breaking Bad", "To Kill a Mockingbird", "This site"]);
  });
});

describe("fillCurrentlyRow", () => {
  const picked = { title: "Portal 2", subtitle: "Valve", url: "https://store.steampowered.com/app/620/", imageURL: "https://assets.example.com/portal-2.jpg", source: "game" } as const;

  it("replaces only what one row is about, and gives back what putting the old content back needs", async () => {
    await db.update(currently).set({ shown: false }).where(eq(currently.title, "Fallout 4"));
    const rowsBefore = await getCurrentlyRows();
    const row = rowsBefore[1];

    const before = await fillCurrentlyRow(row.id, picked);
    expect(await getCurrentlyRows()).toEqual(rowsBefore.with(1, { ...row, ...picked }));

    if (!before) throw new Error("The row wasn't filled");
    await fillCurrentlyRow(row.id, before);
    expect(await getCurrentlyRows()).toEqual(rowsBefore);
  });

  it("gives null for a row that was deleted", async () => {
    expect(await fillCurrentlyRow(9999, picked)).toBeNull();
  });
});
