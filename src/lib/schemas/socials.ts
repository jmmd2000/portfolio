import { z } from "zod";
import { isHTTPSAddress } from "./httpsURL";
import { requiredText } from "./requiredText";

const mailtoPrefix = "mailto:";

/** Only web pages and email addresses */
function isSafeLink(url: string): boolean {
  if (url.startsWith(mailtoPrefix)) {
    return z.email().safeParse(url.slice(mailtoPrefix.length)).success;
  }
  return isHTTPSAddress(url);
}

export const socialSchema = z.object({
  name: requiredText("name", 40),
  url: z.string().trim().refine(isSafeLink, "Use a full https:// address, or mailto: and an email address."),
});

export type SocialInput = z.infer<typeof socialSchema>;
