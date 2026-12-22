import type { FormValues } from "$lib/components/form/formDrafts.svelte";
import { monthLabel } from "$lib/months";
import type { Job, Qualification, SkillCategory } from "$lib/server/content/cv";

export const newJob: FormValues = { title: "", company: "", companyURL: "", location: "", logoURL: "", startDate: "", endDate: "", bullets: "", tags: "" };
export const newSkillCategory: FormValues = { category: "", items: "" };
export const newQualification: FormValues = { degree: "", institution: "", location: "", grade: "", startYear: "", endYear: "" };

/** A saved job as the text its form shows */
export function jobValues(job: Job): FormValues {
  return {
    title: job.title,
    company: job.company,
    companyURL: job.companyURL ?? "",
    location: job.location ?? "",
    logoURL: job.logoURL,
    startDate: monthLabel(job.startDate),
    endDate: job.endDate ? monthLabel(job.endDate) : "",
    bullets: job.bullets.join("\n"),
    tags: job.tags.join(", "),
  };
}

/** A saved skill category as the text its form shows */
export function skillCategoryValues(category: SkillCategory): FormValues {
  return { category: category.category, items: category.items.join("\n") };
}

/** A saved qualification as the text its form shows */
export function qualificationValues(qualification: Qualification): FormValues {
  return {
    degree: qualification.degree,
    institution: qualification.institution,
    location: qualification.location ?? "",
    grade: qualification.grade,
    startYear: String(qualification.startYear),
    endYear: String(qualification.endYear),
  };
}
