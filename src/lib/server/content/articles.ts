import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "$lib/server/db";
import { articleSlugRedirects, articles } from "$lib/server/db/schema";
import type { ArticleInput, NewArticleInput } from "$lib/schemas/article";

const homeArticleCount = 5;

/** The newer ID goes first when two articles share a publish date, so their order is the same on every page */
const newestFirst = [desc(articles.publishedAt), desc(articles.id)];

export type Article = typeof articles.$inferSelect;

export interface PublishedArticle {
  slug: string;
  title: string;
  summary: string;
  body: string;
  publishedAt: Date;
}

interface PublishedArticleRow {
  slug: string;
  title: string;
  summary: string;
  body: string;
  publishedAt: Date | null;
}

function toPublishedArticle(row: PublishedArticleRow): PublishedArticle {
  // The database refuses a published article without a date, so this only fails if that check is removed
  if (row.publishedAt === null) throw new Error(`The article "${row.slug}" is published but has no publish date`);

  return { slug: row.slug, title: row.title, summary: row.summary, body: row.body, publishedAt: row.publishedAt };
}

/** Published articles, newest first. A limit keeps only the newest few */
async function findPublishedArticles(limit?: number): Promise<PublishedArticle[]> {
  const query = db
    .select({
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      body: articles.body,
      publishedAt: articles.publishedAt,
    })
    .from(articles)
    .where(eq(articles.published, true))
    .orderBy(...newestFirst)
    .$dynamic();
  const rows = limit === undefined ? await query : await query.limit(limit);

  return rows.map(toPublishedArticle);
}

export async function getPublishedArticles(): Promise<PublishedArticle[]> {
  return findPublishedArticles();
}

/** The five newest published articles, for the home page */
export async function getHomeArticles(): Promise<PublishedArticle[]> {
  return findPublishedArticles(homeArticleCount);
}

export interface ShownArticle extends Omit<PublishedArticle, "publishedAt"> {
  id: number;
  published: boolean;
  /** Null when the article has never been published */
  publishedAt: Date | null;
}

/** Any article by its slug, published or not, for the signed-in admin's view of the site */
export async function getArticleBySlug(slug: string): Promise<ShownArticle | null> {
  const [article] = await db
    .select({ id: articles.id, slug: articles.slug, title: articles.title, summary: articles.summary, body: articles.body, published: articles.published, publishedAt: articles.publishedAt })
    .from(articles)
    .where(eq(articles.slug, slug));
  return article ?? null;
}

export interface ArticleLink {
  slug: string;
  title: string;
}

/** The published article that comes after this one, newest first. Null for the oldest one, and for one that isn't published */
export async function getNextArticle(slug: string): Promise<ArticleLink | null> {
  const published = await db
    .select({ slug: articles.slug, title: articles.title })
    .from(articles)
    .where(eq(articles.published, true))
    .orderBy(...newestFirst);
  const position = published.findIndex(article => article.slug === slug);
  if (position === -1) return null;

  return published[position + 1] ?? null;
}

/** The slugs of published articles, newest first, for the sitemap */
export async function getPublishedArticleSlugs(): Promise<string[]> {
  const rows = await db
    .select({ slug: articles.slug })
    .from(articles)
    .where(eq(articles.published, true))
    .orderBy(...newestFirst);
  return rows.map(row => row.slug);
}

export async function countPublishedArticles(): Promise<number> {
  return db.$count(articles, eq(articles.published, true));
}

/** Every article, drafts included, newest first. For the admin */
export async function getAllArticles(): Promise<Article[]> {
  return db.select().from(articles).orderBy(desc(articles.createdAt));
}

export async function getArticle(id: number): Promise<Article | null> {
  const [article] = await db.select().from(articles).where(eq(articles.id, id));
  return article ?? null;
}

/**
 * Whether another article uses this slug now, or used it before a rename, since its old address still redirects
 * there. Pass the article being edited, so its own slugs, old and current, don't count.
 */
export async function isSlugTaken(slug: string, editedArticleID: number | null = null): Promise<boolean> {
  const sameSlug = eq(articles.slug, slug);
  const sameOldSlug = eq(articleSlugRedirects.oldSlug, slug);
  const [currentCount, oldCount] = await Promise.all([
    db.$count(articles, editedArticleID === null ? sameSlug : and(sameSlug, ne(articles.id, editedArticleID))),
    db.$count(articleSlugRedirects, editedArticleID === null ? sameOldSlug : and(sameOldSlug, ne(articleSlugRedirects.articleID, editedArticleID))),
  ]);
  return currentCount + oldCount > 0;
}

/** Adds a draft article with an empty body and returns it */
export async function createArticle(input: NewArticleInput): Promise<Article> {
  const [created] = await db
    .insert(articles)
    .values({ ...input, body: "" })
    .returning();
  if (!created) throw new Error("The article wasn't created");

  return created;
}

/**
 * Saves an article. The publish date is set the first time it's published and kept after that. Renaming an article
 * that was already published keeps its old slug as a redirect, and taking back one of its own old slugs removes
 * that redirect. Returns null when there's no article with the id.
 */
export async function updateArticle(id: number, input: ArticleInput): Promise<Article | null> {
  return db.transaction(async transaction => {
    const [existing] = await transaction.select().from(articles).where(eq(articles.id, id));
    if (!existing) return null;

    if (input.slug !== existing.slug) {
      await transaction.delete(articleSlugRedirects).where(and(eq(articleSlugRedirects.oldSlug, input.slug), eq(articleSlugRedirects.articleID, id)));
      // A slug only needs a redirect if it was public, so a draft's rename or a rename in the same save as the first publish leaves none
      if (existing.publishedAt !== null) await transaction.insert(articleSlugRedirects).values({ oldSlug: existing.slug, articleID: id });
    }

    const publishedAt = input.published && existing.publishedAt === null ? new Date() : existing.publishedAt;
    const [updated] = await transaction
      .update(articles)
      .set({ ...input, publishedAt })
      .where(eq(articles.id, id))
      .returning();
    return updated ?? null;
  });
}

export interface SlugRedirect {
  /** The article's current slug */
  slug: string;
  published: boolean;
}

/** Where an old slug points now: the article's current slug, and whether it's published. Null when the slug was never renamed away */
export async function getSlugRedirect(oldSlug: string): Promise<SlugRedirect | null> {
  const [redirect] = await db
    .select({ slug: articles.slug, published: articles.published })
    .from(articleSlugRedirects)
    .innerJoin(articles, eq(articleSlugRedirects.articleID, articles.id))
    .where(eq(articleSlugRedirects.oldSlug, oldSlug));
  return redirect ?? null;
}

export async function deleteArticle(id: number): Promise<boolean> {
  const deleted = await db.delete(articles).where(eq(articles.id, id)).returning({ id: articles.id });
  return deleted.length > 0;
}
