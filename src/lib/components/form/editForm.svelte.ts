import type { SubmitFunction } from "@sveltejs/kit";
import { tick, untrack } from "svelte";
import { invalidateAll } from "$app/navigation";
import { savedTimeLabel } from "$lib/savedTime";
import { formDrafts, type FormValues } from "./formDrafts.svelte";
import { actionWord, failureText, type ActionWord, type FieldErrors, type FormResult, type SubmissionStatus } from "./formResult";

interface EditFormOptions {
  /** The key unsaved text is kept under. Without one it's only kept while the form is on the page */
  draftKey?: string;
  /** The saved text, or the empty fields of a form that adds something. Undefined once the item has been deleted */
  saved: () => FormValues | undefined;
  /** The page's `form` prop, which holds this form's result and its text when it was sent without JavaScript */
  firstResult?: (FormResult & { values?: FormValues }) | null;
  /** Whether the page is still there once an item is deleted, as a list's page is. A page for one item isn't */
  onList?: boolean;
  /** Called after a save, once the page has its new data */
  onsaved?: () => void | Promise<void>;
  /** Called after a delete, and it loads the page's data again */
  ondeleted?: () => void | Promise<void>;
}

/** The end of a field's name that says which item it belongs to, in a form with several: "-3" in "url-3" */
function itemPart(fieldName: string): string {
  return fieldName.slice(fieldName.indexOf("-"));
}

/** Moves focus to the first field with an error, and names it when it's the only one */
function focusFirstError(form: HTMLFormElement): string {
  const fields = [...form.querySelectorAll<HTMLElement>("[data-invalid]")];
  const controls = [...(fields[0]?.querySelectorAll<HTMLElement>("input, textarea, button") ?? [])];
  controls.find(control => control.checkVisibility())?.focus();

  return fields.length === 1 ? `Not saved. Check the ${fields[0].dataset.fieldName}.` : "Not saved. Check the fields in red.";
}

/**
 * The text, errors and status of one form that saves something. Bind its fields to `values`, pass `submit` to
 * `use:enhance` and `handleInput` to the form's `oninput`. Create it while a component starts.
 *
 * Text that isn't saved is never replaced. Each field that was typed in keeps its text through a save, a failed save
 * and new data for the page, and is kept in `formDrafts` too.
 */
export class EditForm {
  values = $state<FormValues>({});
  errors = $state.raw<FieldErrors>({});
  #outcome = $state.raw<SubmissionStatus>();
  /** What each field held when it last matched the saved text. A field that still holds it hasn't been typed in */
  #base: FormValues;
  #saving = false;
  #onPage = true;
  readonly #options: EditFormOptions;

  readonly hasChanges = $derived(Object.keys(this.#changes()).length > 0);

  readonly status: SubmissionStatus | undefined = $derived.by(() => {
    if (this.#outcome?.kind === "success" && this.hasChanges) return { kind: "note", text: "Unsaved changes" };
    return this.#outcome ?? (this.hasChanges ? { kind: "note", text: "Unsaved changes" } : undefined);
  });

  constructor(options: EditFormOptions) {
    this.#options = options;
    this.#base = options.saved() ?? {};

    const result = options.firstResult;
    this.values = { ...this.#base };
    if (result?.values) {
      // A browser sends nothing for an unticked checkbox
      for (const name of Object.keys(this.#base)) this.values[name] = result.values[name] ?? "";
    }
    if (result?.errors) this.#fail(result.errors, "Not saved. Check the fields in red.");
    else if (result?.problem) this.#fail({}, result.problem);
    else if (result) this.#succeed(result);

    $effect(() => {
      untrack(() => this.#restoreDraft());
      return () => (this.#onPage = false);
    });
    $effect(() => {
      options.saved();
      untrack(() => this.#takeSaved());
    });
  }

  #fail(errors: FieldErrors, text: string): void {
    this.errors = errors;
    this.#outcome = { kind: "error", text };
  }

  #succeed(result: FormResult): void {
    const now = new Date(); // eslint-disable-line svelte/prefer-svelte-reactivity -- it's read once and never changed
    this.errors = {};
    this.#outcome = { kind: "success", text: result.message ?? savedTimeLabel(now, now) };
  }

  /** The fields whose text isn't the saved text */
  #changes(): FormValues {
    const saved = this.#options.saved() ?? {};
    return Object.fromEntries(Object.entries(this.values).filter(([name, text]) => text !== (saved[name] ?? "")));
  }

  #keepDraft(): void {
    const key = this.#options.draftKey;
    if (key === undefined) return;

    if (this.hasChanges) formDrafts.keep(key, this.#changes());
    else formDrafts.clear(key);
  }

  #clearDraft(): void {
    if (this.#options.draftKey !== undefined) formDrafts.clear(this.#options.draftKey);
  }

  /**
   * Finishes a save or a delete whose form was left before the answer came. `saved` may belong to another item by now,
   * so the draft becomes what was typed after the text was sent.
   */
  async #finishOffPage(submitted: FormValues): Promise<void> {
    const typedSince = Object.entries(this.values).filter(([name, text]) => text !== submitted[name]);
    if (this.#options.draftKey !== undefined && typedSince.length > 0) formDrafts.keep(this.#options.draftKey, Object.fromEntries(typedSince));
    else this.#clearDraft();
    await invalidateAll();
  }

  /** The item was deleted somewhere else. In a list, its row goes and unsaved text stays, ready to be added again */
  async #handleGone(word: ActionWord): Promise<void> {
    if (!this.#options.onList) return;

    if (word === "deleted") {
      this.#clearDraft();
      if (this.#onPage) await this.#options.ondeleted?.();
      return;
    }
    if (this.#options.draftKey !== undefined) formDrafts.keep(this.#options.draftKey, { ...this.values });
    await invalidateAll();
  }

  async #showRefusal({ errors, problem }: FormResult, form: HTMLFormElement): Promise<void> {
    this.#fail(errors ?? {}, problem ?? "");
    if (!errors) return;

    // The fields are only marked once Svelte has updated the page
    await tick();
    this.#fail(errors, focusFirstError(form));
  }

  /** Puts kept text back in its fields. What was typed before the page's script started wins over it */
  #restoreDraft(): void {
    const key = this.#options.draftKey;
    if (key === undefined) return;

    formDrafts.load();
    this.values = { ...this.values, ...formDrafts.get(key), ...this.#changes() };
    this.#keepDraft();
  }

  /** Updates the fields that haven't been typed in to the newest saved text */
  #takeSaved(): void {
    const saved = this.#options.saved();
    if (!saved) return;

    const names = Object.keys(this.values);
    const typed = names.filter(name => this.values[name] !== (this.#base[name] ?? ""));
    const typedItems = typed.map(itemPart);
    // A deleted item's other fields stay too, because adding it again needs all of them
    const kept = names.filter(name => typed.includes(name) || (!(name in saved) && typedItems.includes(itemPart(name))));
    this.values = { ...saved, ...Object.fromEntries(kept.map(name => [name, this.values[name]])) };
    this.#base = saved;
    this.#keepDraft();
  }

  handleInput = (): void => {
    this.#outcome = undefined;
    if (!this.hasChanges) this.errors = {};
    this.#keepDraft();
  };

  /** Puts these fields, or every field, back to the saved text */
  discard(names = Object.keys(this.values)): void {
    const saved = this.#options.saved() ?? {};
    for (const name of names) this.values[name] = saved[name] ?? "";
    this.#base = { ...saved };
    this.handleInput();
  }

  submit: SubmitFunction<FormResult, FormResult> = ({ action, cancel, formElement }) => {
    if (this.#saving) {
      cancel();
      return;
    }
    this.#saving = true;
    const word = actionWord(action);
    const submitted = { ...this.values };
    this.#outcome = { kind: "note", text: word === "deleted" ? "Deleting" : "Saving" };

    return async ({ result, update }) => {
      this.#saving = false;

      if (result.type === "error") {
        this.#fail(this.errors, failureText(word, result.status));
        if (result.status === 404) await this.#handleGone(word);
        return;
      }
      if (result.type === "failure") {
        await this.#showRefusal(result.data ?? {}, formElement);
        return;
      }
      if (result.type === "redirect") {
        this.#clearDraft();
        await update();
        return;
      }
      if (!this.#onPage) {
        await this.#finishOffPage(submitted);
        return;
      }
      if (word === "deleted") {
        this.#clearDraft();
        await this.#options.ondeleted?.();
        return;
      }

      // The sent text is saved now, so a field that still holds it takes the saved text, which the server has trimmed
      this.#base = submitted;
      await invalidateAll();
      this.#takeSaved();
      this.#succeed(result.data ?? {});
      // An item that was deleted somewhere else has been added again, as a new item
      if (!this.#options.saved()) this.#clearDraft();
      await this.#options.onsaved?.();
    };
  };
}
