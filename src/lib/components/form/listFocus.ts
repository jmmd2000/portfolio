/** The first thing to focus in a row: its link, or the button that asks to delete it */
function firstControl(row: Element | null | undefined): HTMLElement | null {
  return row?.querySelector<HTMLElement>("a[href], summary") ?? null;
}

/**
 * Notes where the pressed Delete button's row sits in its list. Call it before the row goes. The function it returns
 * moves focus to the next row, the previous one if the last row went, or the page's first control if the list is empty.
 */
export function focusAfterDelete(pressed: HTMLElement | null): () => void {
  const row = pressed?.closest("li");
  const neighbour = row?.nextElementSibling ?? row?.previousElementSibling;
  return () => {
    const control = firstControl(neighbour) ?? document.querySelector<HTMLElement>("main a[href], main button");
    control?.focus();
  };
}

/** Puts focus back on the pressed move button, or on the other one when the row can't move any further that way */
export function focusAfterMove(form: HTMLFormElement, pressed: HTMLElement | null): void {
  // form.elements also holds the buttons that sit elsewhere on the page and name this form
  const buttons = [...form.elements].filter(element => element instanceof HTMLButtonElement);
  const button = pressed?.matches(":disabled") ? buttons.find(element => element.name === "direction" && !element.disabled) : pressed;
  button?.focus();
}
