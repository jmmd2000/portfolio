import { z } from "zod";

/** A web address typed in full, with both slashes */
export function isHTTPSAddress(text: string): boolean {
  return /^https:\/\/[^/\\]/i.test(text) && z.url({ protocol: /^https$/ }).safeParse(text).success;
}

const addressMessage = "Start the address with https://";

export function httpsURL(label: string) {
  return z.string().trim().min(1, `Add the ${label}.`).refine(isHTTPSAddress, addressMessage);
}

/** A web address, or null when it's left empty */
export const optionalHTTPSURL = z
  .string()
  .trim()
  .refine(text => text === "" || isHTTPSAddress(text), addressMessage)
  .transform(text => (text === "" ? null : text));
