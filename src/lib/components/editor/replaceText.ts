export interface TextEdit {
  start: number;
  end: number;
  inserted: string;
}

/** The one edit that turns a text into another: what to put in place of the characters from start to end */
export function findEdit(before: string, after: string): TextEdit {
  const shorterLength = Math.min(before.length, after.length);

  let start = 0;
  while (start < shorterLength && before[start] === after[start]) start += 1;

  let sameAtEnd = 0;
  while (sameAtEnd < shorterLength - start && before[before.length - 1 - sameAtEnd] === after[after.length - 1 - sameAtEnd]) sameAtEnd += 1;

  return { start, end: before.length - sameAtEnd, inserted: after.slice(start, after.length - sameAtEnd) };
}

/** Changes a textarea's text as if it was typed, so Ctrl+Z undoes it. The textarea has to be visible, and gets focus */
export function replaceText(field: HTMLTextAreaElement, text: string): void {
  const edit = findEdit(field.value, text);
  field.focus();
  field.setSelectionRange(edit.start, edit.end);

  // Deprecated, but nothing else changes a textarea and keeps its undo history
  if (document.execCommand("insertText", false, edit.inserted)) return;

  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}
