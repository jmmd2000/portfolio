import type { Page, Route } from "@playwright/test";
import { itemForm, openAdminPage, openItem, typeItIn } from "./adminItems";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";
import { holdPost } from "./heldResponse";

function result(title: string, details: Record<string, unknown> = {}) {
  const slug = title.toLowerCase().replaceAll(" ", "-");
  return {
    title,
    subtitle: "Studio · 2020",
    maker: "Studio",
    pageURL: `https://example.com/${slug}`,
    thumbnailURL: `https://example.com/${slug}-small.jpg`,
    coverURL: `https://example.com/${slug}.jpg`,
    ...details,
  };
}

/** Answers the searches in the browser, so the server never asks a real service */
async function answerSearches(page: Page, answer: (query: string, route: Route) => Promise<void>): Promise<void> {
  await page.route(
    url => url.pathname === "/api/admin/covers",
    async route => {
      if (route.request().method() === "GET") await answer(new URL(route.request().url()).searchParams.get("query") ?? "", route);
      else await route.fulfill({ status: 201, json: { url: "https://assets.e2e.invalid/copy.jpg" } });
    }
  );
}

/** Every search finds one thing, called what was typed */
async function findWhatIsTyped(page: Page): Promise<void> {
  await answerSearches(page, (query, route) => route.fulfill({ json: [result(query)] }));
}

async function pick(page: Page, title: string): Promise<void> {
  await page.getByRole("searchbox").fill(title);
  await page.getByRole("list", { name: "Results" }).getByRole("button", { name: title }).click();
}

test.beforeEach(async ({ page }) => {
  await createAdmin();
  await logIn(page);
});

test("a pick saves the row but not its label, and each Undo puts back the one before", async ({ page }) => {
  await findWhatIsTyped(page);
  await openAdminPage(page, "/admin/currently");
  await openItem(page, "Watching Breaking Bad");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await pick(page, "Severance");
  await expect(page.getByRole("link", { name: "Watching Severance" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Watching" })).toBeFocused();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await pick(page, "Andor");
  await expect(page.getByRole("link", { name: "Watching Andor" })).toBeVisible();

  const undo = page.getByRole("button", { name: "Undo" });
  await undo.click();
  await expect(page.getByRole("link", { name: "Watching Severance" })).toBeVisible();
  await undo.click();
  await expect(page.getByRole("link", { name: "Watching Breaking Bad" })).toBeVisible();
  await expect(undo).toHaveCount(0);

  const row = await typeItIn(page, "Watching");
  await expect(row.getByLabel("Artist or author")).toHaveValue("Vince Gilligan");
  await expect(row.getByLabel("Link")).toHaveValue("https://www.tvmaze.com/shows/169/breaking-bad");
  await expect(row.locator('[name="imageURL"]')).toHaveValue(/static\.tvmaze\.com/);
});

test("a cover that can't be copied leaves the row as it was, and says so", async ({ page }) => {
  await findWhatIsTyped(page);
  await page.route(
    url => url.pathname === "/api/admin/covers",
    route => (route.request().method() === "POST" ? route.fulfill({ status: 502 }) : route.fallback())
  );
  await openAdminPage(page, "/admin/currently?item=row-3");
  await pick(page, "Severance");

  await expect(page.getByRole("status").filter({ hasText: "cover" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Severance" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: "Watching Breaking Bad" })).toBeVisible();
});

test("an answer to older text is dropped, and a screen reader hears each step", async ({ page }) => {
  let answerFirst = (): void => {};
  const firstIsHeld = new Promise<void>(resolve => (answerFirst = resolve));
  await answerSearches(page, async (query, route) => {
    if (query === "first") await firstIsHeld;
    if (query === "broken") await route.fulfill({ status: 502 });
    else await route.fulfill({ json: query === "nothing" ? [] : [result(query)] }).catch(() => {});
  });
  await openAdminPage(page, "/admin/currently?item=row-3");
  const search = page.getByRole("searchbox");
  const status = page.getByRole("region", { name: "Watching" }).getByRole("status").nth(1);

  const firstAsked = page.waitForRequest(/query=first/);
  await search.fill("first");
  await expect(status).toHaveText("Searching");
  await firstAsked;
  await search.fill("second");
  await expect(status).toHaveText("1 result");
  answerFirst();
  await search.fill("nothing");
  await expect(status).toContainText("nothing");
  await expect(page.getByRole("button", { name: "first" })).toHaveCount(0);
  await search.fill("broken");
  await expect(status).toHaveClass(/error/);
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("a games row lists the games last played, and still searches when they can't load", async ({ page }) => {
  await findWhatIsTyped(page);
  let working = true;
  await page.route("**/api/admin/covers/last-played", route =>
    working ? route.fulfill({ json: { hasAccount: true, games: [result("Portal 2", { subtitle: "Saturday" })] } }) : route.fulfill({ status: 502 })
  );
  await openAdminPage(page, "/admin/currently?item=row-2");
  await expect(page.getByRole("list", { name: "Last played" }).getByRole("button", { name: "Portal 2 Saturday" })).toBeVisible();

  working = false;
  await page.reload();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await pick(page, "Hades");
  await expect(page.getByRole("link", { name: "Playing Hades" })).toBeVisible();
});

test("without a Steam account a games row says nothing about one", async ({ page }) => {
  await openAdminPage(page, "/admin/currently?item=row-2");

  await expect(page.getByRole("searchbox")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Last played" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("a pick keeps text that was typed and not saved, and saving that text ends the Undo", async ({ page }) => {
  await findWhatIsTyped(page);
  await openAdminPage(page, "/admin/currently?item=row-3");
  let row = await typeItIn(page, "Watching");
  await row.getByLabel("Artist or author").fill("Not saved yet");
  await row.getByRole("link", { name: "Search" }).click();
  await pick(page, "Severance");
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();

  row = await typeItIn(page, "Watching");
  await expect(row.getByLabel("Title")).toHaveValue("Severance");
  await expect(row.getByLabel("Artist or author")).toHaveValue("Not saved yet");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByRole("status")).toContainText("Saved");
  await row.getByRole("link", { name: "Search" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

test("a pick that ends after another row was opened leaves that row alone, and can still be undone", async ({ page }) => {
  await findWhatIsTyped(page);
  const finishCopy = await holdPost(page, "/api/admin/covers", { url: "https://assets.e2e.invalid/copy.jpg" });
  await openAdminPage(page, "/admin/currently?item=row-3");
  await pick(page, "Severance");
  // A second click while it saves does nothing. Playwright only clicks a disabled button when it's forced
  await page.getByRole("button", { name: "Severance" }).click({ force: true });
  await openItem(page, "Reading To Kill a Mockingbird");
  await page.getByRole("searchbox", { name: "Search books" }).fill("Piranesi");
  await page.getByRole("button", { name: "Move Breaking Bad up" }).click();
  finishCopy();

  await expect(page.getByRole("link", { name: "Watching Severance" })).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("Piranesi");
  await openItem(page, "Watching Severance");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("link", { name: "Watching Breaking Bad" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

test("a new row asks what to search, and the pick adds it", async ({ page }) => {
  await findWhatIsTyped(page);
  await openAdminPage(page, "/admin/currently");
  await page.getByRole("link", { name: "Add row" }).click();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await page.getByRole("radio", { name: "Books" }).check();
  await pick(page, "Piranesi");

  await expect(page.getByRole("link", { name: "Reading Piranesi" })).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("heading", { name: "Reading" })).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "added" })).toBeVisible();
});

test("a row remembers what it searches when its label changes", async ({ page }) => {
  await openAdminPage(page, "/admin/currently?item=row-2&typed");
  const row = itemForm(page, "Playing");
  await row.getByRole("radio", { name: "Spotify" }).check();
  await row.getByLabel("Label").fill("Obsessed with");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Obsessed with Fallout 4" })).toBeVisible();

  await page.goto("/admin/currently?item=row-2");
  await expect(page.getByRole("searchbox", { name: "Search Spotify" })).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the search opens on its own without the keyboard, and goes back to its row", async ({ page }) => {
    await openAdminPage(page, "/admin/currently");
    await openItem(page, "Watching Breaking Bad");

    await expect(page.getByRole("heading", { name: "Watching" })).toBeFocused();
    await expect(page.getByRole("link", { name: "Watching Breaking Bad" })).toBeHidden();
    await page.getByRole("region", { name: "Edit" }).getByRole("link", { name: "Currently" }).click();
    await expect(page.getByRole("link", { name: "Watching Breaking Bad" })).toBeFocused();
  });
});

test("the typed form saves without scripts", async ({ page, browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  const plainPage = await context.newPage();
  await plainPage.goto("/admin/currently?item=row-3");
  await expect(plainPage.getByRole("searchbox")).toBeHidden();
  const row = await typeItIn(plainPage, "Watching");
  await row.getByLabel("Title").fill("Severance");
  await row.getByRole("button", { name: "Save" }).click();

  await expect(row.getByLabel("Title")).toHaveValue("Severance");
  await expect(plainPage.getByRole("link", { name: "Watching Severance" })).toBeVisible();
  await context.close();
});
