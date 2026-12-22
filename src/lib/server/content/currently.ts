import { asc, eq } from "drizzle-orm";
import { db } from "$lib/server/db";
import { currently } from "$lib/server/db/schema";
import type { CurrentlyContent, CurrentlyRowInput } from "$lib/schemas/currentlyRow";
import { moveRow, nextSort } from "./sortOrder";

export type CurrentlyRow = typeof currently.$inferSelect;

const homeRowCount = 4;

/** Every row, shown or hidden, in sort order. For the admin */
export async function getCurrentlyRows(): Promise<CurrentlyRow[]> {
  return db.select().from(currently).orderBy(asc(currently.sort));
}

/** The first four shown rows, in sort order, for the home page */
export async function getShownCurrentlyRows(): Promise<CurrentlyRow[]> {
  return db.select().from(currently).where(eq(currently.shown, true)).orderBy(asc(currently.sort)).limit(homeRowCount);
}

/** Adds a row after the others and returns it */
export async function createCurrentlyRow(input: CurrentlyRowInput): Promise<CurrentlyRow> {
  const [created] = await db
    .insert(currently)
    .values({ ...input, sort: await nextSort(currently) })
    .returning();
  if (!created) throw new Error("The row wasn't created");

  return created;
}

export async function updateCurrentlyRow(id: number, input: CurrentlyRowInput): Promise<CurrentlyRow | null> {
  const [updated] = await db.update(currently).set(input).where(eq(currently.id, id)).returning();
  return updated ?? null;
}

/** Replaces what a row is about, and leaves its label, its place and whether it's shown. Returns what it was about before, or null when there's no such row */
export async function fillCurrentlyRow(id: number, content: CurrentlyContent): Promise<CurrentlyContent | null> {
  return db.transaction(async transaction => {
    const [before] = await transaction
      .select({ title: currently.title, subtitle: currently.subtitle, url: currently.url, imageURL: currently.imageURL, source: currently.source })
      .from(currently)
      .where(eq(currently.id, id))
      .for("update");
    if (!before) return null;

    await transaction.update(currently).set(content).where(eq(currently.id, id));
    return before;
  });
}

export async function showCurrentlyRow(id: number, shown: boolean): Promise<boolean> {
  const updated = await db.update(currently).set({ shown }).where(eq(currently.id, id)).returning({ id: currently.id });
  return updated.length > 0;
}

export async function deleteCurrentlyRow(id: number): Promise<boolean> {
  const deleted = await db.delete(currently).where(eq(currently.id, id)).returning({ id: currently.id });
  return deleted.length > 0;
}

/** Swaps a row with the one above or below it. Does nothing when it's already at that end */
export async function moveCurrentlyRow(id: number, direction: "up" | "down"): Promise<void> {
  await moveRow(currently, id, direction);
}
