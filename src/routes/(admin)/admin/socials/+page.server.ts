import { error, fail } from "@sveltejs/kit";
import { z } from "zod";
import { requireAdmin } from "$lib/server/auth/requireAdmin";
import { deleteSocial, moveSocial, saveSocials } from "$lib/server/content/socials";
import { formText } from "$lib/server/formText";
import { socialSchema, type SocialInput } from "$lib/schemas/socials";
import type { Actions } from "./$types";

const idSchema = z.coerce.number().int().positive();
const directionSchema = z.enum(["up", "down"]);

/** The link's id from the form's hidden fields. */
function socialID(values: Record<string, string>): number {
  const result = idSchema.safeParse(values.id);
  if (!result.success) error(400, "No social link with that id");
  return result.data;
}

interface SubmittedLinks {
  changed: Map<number, SocialInput>;
  added: SocialInput[];
  /** What's wrong, by field name, like "url-3" */
  errors: Record<string, string[]>;
}

/** Reads every link in the form. A saved link's fields end in its id, like "name-3", and a new one's in "new" and maybe more */
function readLinks(values: Record<string, string>): SubmittedLinks {
  const links: SubmittedLinks = { changed: new Map(), added: [], errors: {} };

  for (const nameField of Object.keys(values).filter(field => field.startsWith("name-"))) {
    const key = nameField.slice("name-".length);
    const typed = { name: values[nameField], url: values[`url-${key}`] ?? "" };
    const isNew = key.startsWith("new");
    if (isNew && typed.name.trim() === "" && typed.url.trim() === "") continue;

    const result = socialSchema.safeParse(typed);
    if (!result.success) {
      for (const [field, messages] of Object.entries(z.flattenError(result.error).fieldErrors)) links.errors[`${field}-${key}`] = messages;
    } else if (isNew) {
      links.added.push(result.data);
    } else {
      links.changed.set(socialID({ id: key }), result.data);
    }
  }
  return links;
}

export const actions: Actions = {
  save: async ({ request, locals }) => {
    requireAdmin(locals);

    const values = formText(await request.formData());
    const { changed, added, errors } = readLinks(values);
    if (Object.keys(errors).length > 0) return fail(400, { values, errors });

    const saved = await saveSocials(changed, added);
    if (!saved) error(404, "No social link with that id");
    return {};
  },

  move: async ({ request, locals }) => {
    requireAdmin(locals);

    const values = formText(await request.formData());
    const direction = directionSchema.safeParse(values.direction);
    if (!direction.success) error(400, "Move a link up or down");

    await moveSocial(socialID(values), direction.data);
  },

  delete: async ({ request, locals }) => {
    requireAdmin(locals);

    const deleted = await deleteSocial(socialID(formText(await request.formData())));
    if (!deleted) error(404, "No social link with that id");
  },
};
