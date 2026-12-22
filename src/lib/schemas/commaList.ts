import { z } from "zod";

/** A field with items separated by commas, as a list. Empty items are dropped */
export function commaList(label: string, maxLength: number) {
  return z
    .string()
    .transform(splitCommaList)
    .pipe(z.array(z.string().max(maxLength, `Keep each ${label} to ${maxLength} characters or fewer.`)));
}

export function splitCommaList(text: string): string[] {
  return text
    .split(",")
    .map(item => item.trim())
    .filter(item => item !== "");
}
