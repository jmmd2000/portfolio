import { SvelteMap } from "svelte/reactivity";
import { z } from "zod";

/** A form's text by field name. A ticked checkbox is "on" and an unticked one is "" */
export type FormValues = Record<string, string>;

const storagePrefix = "form-draft-";
const valuesSchema = z.record(z.string(), z.string());

function readStored(key: string): FormValues | null {
  try {
    return valuesSchema.parse(JSON.parse(localStorage.getItem(key) ?? ""));
  } catch {
    return null;
  }
}

/**
 * The unsaved text of the admin's forms, each under its form's key, such as "job-3". It holds only the fields that
 * differ from what's saved. A copy in the browser's storage brings it back after a reload or a closed tab.
 */
class FormDrafts {
  readonly #drafts = new SvelteMap<string, FormValues>();
  #loaded = false;

  /** Reads the stored copies, the first time it's called. Call it once the page has mounted, because the server has none */
  load(): void {
    if (this.#loaded) return;
    this.#loaded = true;

    try {
      for (const storedKey of Object.keys(localStorage)) {
        if (!storedKey.startsWith(storagePrefix)) continue;
        const values = readStored(storedKey);
        if (values) this.#drafts.set(storedKey.slice(storagePrefix.length), values);
      }
    } catch {
      // With storage blocked, unsaved text lasts until the page is reloaded
    }
  }

  get(key: string): FormValues | undefined {
    return this.#drafts.get(key);
  }

  has(key: string): boolean {
    return this.#drafts.has(key);
  }

  keys(): string[] {
    return [...this.#drafts.keys()];
  }

  keep(key: string, values: FormValues): void {
    this.#drafts.set(key, values);
    try {
      localStorage.setItem(storagePrefix + key, JSON.stringify(values));
    } catch {
      // As above
    }
  }

  clear(key: string): void {
    // Another tab may have stored text under this key, and this tab only removes its own
    if (!this.#drafts.delete(key)) return;
    try {
      localStorage.removeItem(storagePrefix + key);
    } catch {
      // Nothing was stored
    }
  }
}

export const formDrafts = new FormDrafts();
