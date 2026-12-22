import { z } from "zod";

/** A web address typed in full, with both slashes */
export function isHTTPSAddress(text: string): boolean {
  return /^https:\/\/[^/\\]/i.test(text) && z.url({ protocol: /^https$/ }).safeParse(text).success;
}

export function httpsURL(label: string) {
  return z.string().trim().refine(isHTTPSAddress, `Use a full https:// address for the ${label}`);
}

export function optionalHTTPSURL(label: string) {
  return z
    .string()
    .trim()
    .refine(text => text === "" || isHTTPSAddress(text), `Use a full https:// address for the ${label} or leave it empty`)
    .transform(text => (text === "" ? null : text));
}
