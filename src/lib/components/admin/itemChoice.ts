import { formDrafts } from "$lib/components/form/formDrafts.svelte";

/** A row of an admin list. Choosing it opens its form */
export interface ItemRow {
  /** Its kind and id, like "job-3". The address, the form and the kept draft all use it */
  key: string;
  /** Undefined for an item that was deleted somewhere else while it had unsaved text here */
  id?: number;
  title: string;
  /** A line over the title, like "Playing" */
  above?: string;
  /** A line under the title, like a job's company */
  below?: string;
  /** Leave it out in a list with no pictures. An item without one keeps an empty space */
  imageURL?: string | null;
}

export interface ItemChoice {
  key: string;
  /** Whether the address or a result picked it. A form that only shows by default stays hidden on a phone */
  picked: boolean;
}

/** The form to show: the one asked for if there is such an item, or else the fallback, the first item or an empty form */
export function chooseItem(asked: string | null, keys: string[], newKeys: string[], fallback: string | undefined): ItemChoice {
  if (asked !== null && (keys.includes(asked) || newKeys.includes(asked))) return { key: asked, picked: true };
  if (fallback !== undefined && (keys.includes(fallback) || newKeys.includes(fallback))) return { key: fallback, picked: false };
  return { key: keys[0] ?? newKeys[0], picked: false };
}

/** The row to go to when this one is deleted: the next one, or the one before it */
export function neighbourKey(rows: ItemRow[], key: string): string | undefined {
  const index = rows.findIndex(row => row.key === key);
  return (rows[index + 1] ?? rows[index - 1])?.key;
}

/** Rows for the items of one kind that were deleted somewhere else while they had unsaved text here */
export function deletedRows(kind: string, savedRows: ItemRow[]): ItemRow[] {
  return formDrafts
    .keys()
    .filter(key => key.startsWith(`${kind}-`) && key !== `${kind}-new` && !savedRows.some(row => row.key === key))
    .map(key => ({ key, title: "Deleted item", below: "Has unsaved text" }));
}
