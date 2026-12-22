import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { articleSlugRedirects, articles } from "$lib/server/db/schema";
import { e2eEnvironment } from "./environment";

export async function insertArticle(overrides: Partial<typeof articles.$inferInsert> = {}): Promise<void> {
  const client = postgres(e2eEnvironment.DATABASE_URL_TEST_E2E, { max: 1, onnotice: () => {} });
  const database = drizzle(client, { casing: "snake_case" });

  try {
    await database.insert(articles).values({
      slug: "how-the-sand-falls",
      title: "How the sand falls",
      summary: "One rule per material.",
      body: "## The grid\n\nEach cell holds one material.",
      published: true,
      publishedAt: new Date("2026-10-03T09:00:00Z"),
      ...overrides,
    });
  } finally {
    await client.end();
  }
}

/** Points an old slug at the article that has the given slug now, as a rename would */
export async function insertSlugRedirect(oldSlug: string, currentSlug: string): Promise<void> {
  const client = postgres(e2eEnvironment.DATABASE_URL_TEST_E2E, { max: 1, onnotice: () => {} });
  const database = drizzle(client, { casing: "snake_case" });

  try {
    const [article] = await database.select({ id: articles.id }).from(articles).where(eq(articles.slug, currentSlug));
    if (!article) throw new Error(`No article with the slug "${currentSlug}"`);
    await database.insert(articleSlugRedirects).values({ oldSlug, articleID: article.id });
  } finally {
    await client.end();
  }
}

/** Opens an article in the editor from the admin list, then waits for the page's JavaScript, so typing reaches its handlers */
export async function openEditor(page: Page, title = "How the sand falls"): Promise<void> {
  await page.goto("/admin/articles");
  await page.getByRole("link", { name: title }).click();
  await page.waitForURL(/\/admin\/articles\/\d+$/);
  await page.waitForLoadState("networkidle");
}

/** The draft the editor keeps in the browser, or null */
export function keptDraft(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find(storedKey => storedKey.startsWith("article-draft-"));
    return key ? localStorage.getItem(key) : null;
  });
}
