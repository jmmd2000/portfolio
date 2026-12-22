import { z } from "zod";
import { parseMonth } from "$lib/months";
import { commaList } from "./commaList";
import { httpsURL, optionalHTTPSURL } from "./httpsURL";
import { lineList } from "./lineList";
import { optionalText } from "./optionalText";
import { requiredText } from "./requiredText";

const monthMessage = "Use a month and year, like July 2023";

/** A typed month, stored as the first of that month because the column is a date */
const month = z
  .string()
  .trim()
  .refine(text => parseMonth(text) !== null, monthMessage)
  .transform(text => parseMonth(text) ?? "");

const optionalMonth = z
  .string()
  .trim()
  .refine(text => text === "" || parseMonth(text) !== null, monthMessage)
  .transform(text => parseMonth(text));

export const jobSchema = z
  .object({
    title: requiredText("job title", 80),
    company: requiredText("company", 80),
    companyURL: optionalHTTPSURL,
    location: optionalText("location", 80),
    logoURL: httpsURL("logo"),
    startDate: month,
    endDate: optionalMonth,
    bullets: lineList("bullet", 400),
    tags: commaList("tag", 30),
  })
  .refine(job => job.endDate === null || job.endDate >= job.startDate, { message: "End date can't be before start date", path: ["endDate"] });

export type JobInput = z.infer<typeof jobSchema>;
