import { getPublishedProjects } from "$lib/server/content/projects";
import { pictureSrcset } from "$lib/server/images/smallPictures";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  const projects = await getPublishedProjects();
  return { projects: projects.map(project => ({ ...project, imageSrcset: pictureSrcset(project.imageURL) })) };
};
