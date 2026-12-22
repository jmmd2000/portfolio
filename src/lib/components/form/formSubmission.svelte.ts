import type { SubmitFunction } from "@sveltejs/kit";
import { tick } from "svelte";
import { invalidateAll } from "$app/navigation";
import { actionWord, failureText, type FormResult, type SubmissionStatus } from "./formResult";
import { focusAfterDelete, focusAfterMove } from "./listFocus";

/** A form with buttons and no text, which moves or deletes one item of a list. Pass `submit` to its `use:enhance` */
export class FormSubmission {
  status = $state.raw<SubmissionStatus>();
  readonly #ondeleted?: (form: HTMLFormElement) => void;

  /** `firstResult` is the page's `form` prop. `ondeleted` runs before the page loads its data without the item */
  constructor(firstResult?: FormResult | null, ondeleted?: (form: HTMLFormElement) => void) {
    this.#ondeleted = ondeleted;
    this.#show(firstResult);
  }

  #show(result: FormResult | null | undefined): void {
    if (result?.problem) this.status = { kind: "error", text: result.problem };
    else if (result?.message) this.status = { kind: "success", text: result.message };
  }

  submit: SubmitFunction<FormResult, FormResult> = ({ action, formElement, submitter }) => {
    const word = actionWord(action);
    // Cleared first, so the same message twice in a row is announced twice
    this.status = undefined;

    return async ({ result }) => {
      if (result.type === "error") {
        this.status = { kind: "error", text: failureText(word, result.status) };
        // The list is out of date
        if (result.status === 404) await invalidateAll();
        return;
      }
      if (result.type === "failure" || result.type === "success") this.#show(result.data);
      if (result.type !== "success") return;

      const focusNeighbour = word === "deleted" ? focusAfterDelete(submitter) : undefined;
      if (word === "deleted") this.#ondeleted?.(formElement);
      await invalidateAll();
      // A move can disable the pressed button, and a delete takes the row away, once Svelte has updated the page
      await tick();
      // Focus stays where the user has moved it since
      const focusIsFree = document.activeElement === document.body || document.activeElement === submitter;
      if (!focusIsFree) return;
      if (focusNeighbour) focusNeighbour();
      else focusAfterMove(formElement, submitter);
    };
  };
}
