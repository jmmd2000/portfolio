export type FieldErrors = Record<string, string[] | undefined>;

/** What a form action answers with. The action of every admin form returns this shape */
export type FormResult = {
  /** What's wrong, by field name */
  errors?: FieldErrors;
  /** What's wrong when it isn't about one field */
  problem?: string;
  /** What was done, when "Saved at 14:02" doesn't say it */
  message?: string;
};

export interface SubmissionStatus {
  kind: "note" | "success" | "error";
  text: string;
}

export type ActionWord = "moved" | "deleted" | "saved";

/** What the action does, going by its name: `?/move...`, `?/delete...`, or anything else for a save */
export function actionWord(action: URL): ActionWord {
  if (action.search.startsWith("?/move")) return "moved";
  if (action.search.startsWith("?/delete")) return "deleted";
  return "saved";
}

/** What to say when an action gave no usable answer. Without a status, no answer came back at all */
export function failureText(word: ActionWord, status: number | undefined): string {
  if (status === undefined) return `Not ${word}. The site can't be reached.`;
  if (status === 401) return `Not ${word}. Log in again.`;
  if (status === 404) return `Not ${word}. It was deleted somewhere else.`;
  return `Not ${word}. The site had an error.`;
}
