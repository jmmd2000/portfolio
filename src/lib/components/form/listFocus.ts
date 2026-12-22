/** The first thing to focus in a row: its name when it folds, its Delete button, or the first field of the form that adds an item */
function firstControl(row: Element | null | undefined): HTMLElement | null {
  return row?.querySelector<HTMLElement>("summary") ?? row?.querySelector<HTMLElement>('input:not([type="hidden"])') ?? null;
}

/**
 * Notes where a form's row sits in its list. Call it before the row is deleted. The function it returns moves focus
 * to the next row, the previous one if the last row went, or what follows the list if it's now empty.
 */
export function focusAfterDelete(form: HTMLFormElement): () => void {
  const row = form.closest("li");
  const neighbour = row?.nextElementSibling ?? row?.previousElementSibling ?? row?.parentElement?.nextElementSibling;
  return () => firstControl(neighbour)?.focus();
}

/** Puts focus back on the pressed move button, or on the other one when the row can't move any further that way */
export function focusAfterMove(form: HTMLFormElement, pressed: HTMLElement | null): void {
  const button = pressed?.matches(":disabled") ? form.querySelector<HTMLElement>('button[name="direction"]:not(:disabled)') : pressed;
  button?.focus();
}
