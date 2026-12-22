import { z } from "zod";
import { checkbox } from "./checkbox";
import { coverSources } from "./coverSearch";
import { optionalHTTPSURL } from "./httpsURL";
import { optionalText } from "./optionalText";
import { requiredText } from "./requiredText";

/** The longest title, artist or author a row takes */
export const maxRowText = 80;

export const currentlyRowSchema = z.object({
  label: requiredText("label", 30),
  title: requiredText("title", maxRowText),
  subtitle: optionalText("subtitle", maxRowText),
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

/** What a row is about, which picking a search result replaces */
export const currentlyContentSchema = currentlyRowSchema.pick({ title: true, subtitle: true, url: true, imageURL: true, source: true });

export type CurrentlyContent = z.infer<typeof currentlyContentSchema>;
