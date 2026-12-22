import { asc, eq } from "drizzle-orm";
import { db } from "$lib/server/db";
import { socials } from "$lib/server/db/schema";
import type { SocialInput } from "$lib/schemas/socials";
import { moveRow, nextSort } from "./sortOrder";

export type Social = typeof socials.$inferSelect;

/** The social links, in sort order */
export async function getSocials(): Promise<Social[]> {
  return db.select().from(socials).orderBy(asc(socials.sort));
}

/** Saves changed links and adds new ones after the others, all or nothing. Returns false when a changed link no longer exists */
export async function saveSocials(changed: Map<number, SocialInput>, added: SocialInput[]): Promise<boolean> {
  const firstSort = await nextSort(socials);

  return db.transaction(async transaction => {
    // Locked, so a link can't be deleted between this check and its update
    const existing = await transaction.select({ id: socials.id }).from(socials).for("update");
    const existingIDs = existing.map(row => row.id);
    if ([...changed.keys()].some(id => !existingIDs.includes(id))) return false;

    for (const [id, input] of changed) {
      await transaction.update(socials).set(input).where(eq(socials.id, id));
    }
    if (added.length > 0) {
      await transaction.insert(socials).values(added.map((input, index) => ({ ...input, sort: firstSort + index })));
    }
    return true;
  });
}

/** Deletes one social link, returns false when no link has that id */
export async function deleteSocial(id: number): Promise<boolean> {
  const deleted = await db.delete(socials).where(eq(socials.id, id)).returning({ id: socials.id });
  return deleted.length > 0;
}

/** Swaps a social link with the one above or below it. Does nothing when it's already at that end */
export async function moveSocial(id: number, direction: "up" | "down"): Promise<void> {
  await moveRow(socials, id, direction);
}
