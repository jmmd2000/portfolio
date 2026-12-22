import { z } from "zod";
import { checkbox } from "./checkbox";
import { coverSources } from "./coverSearch";
import { optionalHTTPSURL } from "./httpsURL";
import { optionalText } from "./optionalText";
import { requiredText } from "./requiredText";

export const currentlyRowSchema = z.object({
  label: requiredText("label", 30),
  title: requiredText("title", 80),
  subtitle: optionalText("subtitle", 80),
  url: optionalHTTPSURL,
  imageURL: optionalHTTPSURL,
  /** Empty for a row that has no search */
  source: z
    .union([z.literal(""), z.enum(coverSources)])
    .optional()
    .transform(source => source || null),
  shown: checkbox,
});

export type CurrentlyRowInput = z.infer<typeof currentlyRowSchema>;
