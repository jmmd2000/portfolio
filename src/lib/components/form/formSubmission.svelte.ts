import type { SubmitFunction } from "@sveltejs/kit";
import { tick } from "svelte";
import { invalidateAll } from "$app/navigation";
import { focusAfterDelete, focusAfterMove } from "./listFocus";

export type FieldErrors = Record<string, string[] | undefined>;

/** What a form action answers with. The action of every form that uses FormSubmission returns this shape */
export type FormResult = {
  /** What's wrong, by field name */
  errors?: FieldErrors;
  /** What's wrong when it isn't about one field */
  problem?: string;
  /** What was done, like "GitHub saved." */
  message?: string;
};

export interface SubmissionStatus {
  kind: "success" | "error";
  text: string;
}

interface SubmissionOptions {
  /** Clears the fields after a successful submit, for a form that adds a new item */
  resetOnSuccess?: boolean;
}

function statusFrom(result: FormResult): SubmissionStatus | undefined {
  if (result.problem) return { kind: "error", text: result.problem };
  if (result.errors) return { kind: "error", text: "Not saved. Fix the fields with errors." };
  if (result.message) return { kind: "success", text: result.message };
  return undefined;
}

/** What the action would have done, going by its name: `?/move...`, `?/delete...`, or anything else for a save */
function actionWord(action: URL): "moved" | "deleted" | "saved" {
  if (action.search.startsWith("?/move")) return "moved";
  if (action.search.startsWith("?/delete")) return "deleted";
  return "saved";
}

/** Whether focus is still in the form or was lost with it, and not somewhere the user has moved it since */
function canMoveFocus(form: HTMLFormElement): boolean {
  return document.activeElement === document.body || form.contains(document.activeElement);
}

/** Moves focus to the first field marked with an error, which also scrolls to it and reads the error out */
export function focusFirstError(form: HTMLFormElement): void {
  form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

/**
 * One form's errors and message. Pass `submit` to the form's `use:enhance`.
 *
 * It never sets the page's `form` prop, which every form on a page shares, so a result only changes the form it's for.
 * The fields keep what was typed, unless a successful save clears them with `resetOnSuccess`.
 */
export class FormSubmission {
  errors = $state.raw<FieldErrors>({});
  status = $state.raw<SubmissionStatus>();
  readonly #resetOnSuccess: boolean;

  /** `firstResult` is the page's `form` prop, which holds this form's result when it was sent without JavaScript */
  constructor(firstResult?: FormResult | null, { resetOnSuccess = false }: SubmissionOptions = {}) {
    this.#resetOnSuccess = resetOnSuccess;
    if (firstResult) this.#show(firstResult);
  }

  #show(result: FormResult): void {
    this.errors = result.errors ?? {};
    this.status = statusFrom(result);
  }

  submit: SubmitFunction<FormResult, FormResult> = ({ action, formElement, submitter }) => {
    const word = actionWord(action);
    // Cleared first, so the same message twice in a row is announced twice
    this.status = undefined;

    return async ({ result, update }) => {
      if (result.type === "redirect") {
        await update();
        return;
      }

      if (result.type === "error") {
        this.status = { kind: "error", text: `Not ${word}. Reconnect or log in again.` };
        return;
      }

      if (result.type === "failure") {
        this.#show(result.data ?? {});
        // The fields are only marked once Svelte has updated the page
        await tick();
        focusFirstError(formElement);
        return;
      }

      if (this.#resetOnSuccess) formElement.reset();
      const focusNeighbour = focusAfterDelete(formElement);
      await invalidateAll();
      // A move has nothing to say, and leaves the errors of a form it shares
      if (result.data) this.#show(result.data);

      // A move can disable the pressed button, and a delete takes the row away, once Svelte has updated the page
      await tick();
      if (word === "saved" || !canMoveFocus(formElement)) return;
      if (word === "moved") focusAfterMove(formElement, submitter);
      else focusNeighbour();
    };
  };
}
