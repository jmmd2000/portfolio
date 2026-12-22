import type { Page, Route } from "@playwright/test";
import { createAdmin, logIn } from "./adminSession";
import { insertArticle, keptDraft, openEditor } from "./articles";
import { expect, test } from "./fixtures";

const savedBody = "## The grid\n\nEach cell holds one material.";

async function openArticle(page: Page, body = savedBody): Promise<void> {
  await insertArticle({ published: false, publishedAt: null, body });
  await createAdmin();
  await logIn(page);
  await openEditor(page);
}

/** Holds the editor's next form post until the returned function is called */
async function holdNextPost(page: Page): Promise<() => void> {
  let release = (): void => {};
  const held = new Promise<void>(resolve => (release = resolve));
  await page.route(/\/admin\/articles\/\d+\?\//, async route => {
    await held;
    await route.continue();
  });
  return release;
}

/** Puts the cursor at the end of the body, ready for typing */
async function focusBodyEnd(page: Page): Promise<void> {
  await page.getByLabel("Body").focus();
  await page.keyboard.press("Control+End");
}

test("leaving straight after typing keeps the whole draft", async ({ page }) => {
  await openArticle(page);
  await focusBodyEnd(page);
  await page.keyboard.type(" Twenty minutes of writing.");
  await expect.poll(() => keptDraft(page)).toContain("Twenty minutes");

  await page.keyboard.type(" Last");
  await page.getByRole("link", { name: "Articles" }).click();
  await page.waitForURL("/admin/articles");

  expect(await keptDraft(page)).toContain("Twenty minutes of writing. Last");
});

test("words typed during a save stay in the body, unsaved, with the cursor after them", async ({ page }) => {
  await openArticle(page);
  await focusBodyEnd(page);
  await page.keyboard.type(" Before.");
  const release = await holdNextPost(page);

  const sent = page.waitForRequest(request => request.method() === "POST" && request.url().endsWith("?/save"));
  await page.keyboard.press("Control+s");
  await sent;
  await page.keyboard.type(" During.");
  const loaded = page.waitForResponse(/__data\.json/);
  release();
  await loaded;
  await expect(page.getByLabel("Body")).toBeFocused();
  await page.waitForLoadState("networkidle");
  await page.keyboard.type(" After.");

  await expect(page.getByLabel("Body")).toHaveValue(`${savedBody} Before. During. After.`);
  expect(await keptDraft(page)).toContain("During.");
  await page.reload();
  await expect(page.getByLabel("Body")).toHaveValue(`${savedBody} Before.`);
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Body")).toHaveValue(`${savedBody} Before. During. After.`);
});

test("words typed during a save are still offered after leaving before it finishes", async ({ page }) => {
  await openArticle(page);
  await focusBodyEnd(page);
  await page.keyboard.type(" Before.");
  const release = await holdNextPost(page);

  await page.keyboard.press("Control+s");
  await page.keyboard.type(" During.");
  const saved = page.waitForResponse(response => response.url().endsWith("?/save"));
  await page.getByRole("link", { name: "Articles" }).click();
  await page.waitForURL("/admin/articles");
  release();
  await saved;
  await openEditor(page);
  await page.getByRole("button", { name: "Restore" }).click();

  await expect(page.getByLabel("Body")).toHaveValue(`${savedBody} Before. During.`);
});

test("a save keeps the cursor in the middle of the body", async ({ page }) => {
  await openArticle(page);
  await page.getByLabel("Body").focus();
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("End");
  await page.keyboard.type(" of");

  const loaded = page.waitForResponse(/__data\.json/);
  await page.keyboard.press("Control+s");
  await loaded;
  await page.waitForLoadState("networkidle");
  await page.keyboard.type(" sand");

  await expect(page.getByLabel("Body")).toHaveValue("## The grid of sand\n\nEach cell holds one material.");
});

for (const failure of ["lost connection", "expired session"] as const) {
  test(`a save that fails on a ${failure} leaves the editor open with its text`, async ({ page }) => {
    await openArticle(page);
    await page.getByLabel("Slug").fill("falling-sand");
    await page.getByRole("switch", { name: "Published" }).check();
    await focusBodyEnd(page);
    await page.keyboard.type(" Still here.");

    const abortPost = (route: Route) => route.abort();
    const cookies = await page.context().cookies();
    if (failure === "lost connection") await page.route(/\?\/save/, abortPost);
    else await page.context().clearCookies();
    await page.keyboard.press("Control+s");

    await expect(page.getByRole("status")).toHaveClass(/error/);
    await expect(page.getByLabel("Body")).toHaveValue(`${savedBody} Still here.`);
    await expect(page.getByLabel("Slug")).toHaveValue("falling-sand");
    await expect(page.getByRole("switch", { name: "Published" })).toBeChecked();
    expect(await keptDraft(page)).toContain("Still here.");

    await page.unroute(/\?\/save/, abortPost);
    await page.context().addCookies(cookies);
    await page.keyboard.press("Control+s");
    await expect.poll(() => keptDraft(page)).toBeNull();
    await expect(page.getByRole("status")).not.toHaveClass(/error/);
  });
}

test("Ctrl+Z undoes a shortcut and an Insert block, then the typing before them", async ({ page }) => {
  await openArticle(page);
  const body = page.getByLabel("Body");
  await focusBodyEnd(page);
  await page.keyboard.type(" Typed");
  await page.keyboard.press("Control+b");
  await expect(body).toHaveValue(`${savedBody} Typed**bold text**`);
  await page.locator("summary", { hasText: "Insert" }).click();
  await page.getByRole("button", { name: "Insert table" }).click();
  await expect(body).toHaveValue(/bold text\n\n\| Column/);

  await page.keyboard.press("Control+z");
  await expect(body).toHaveValue(`${savedBody} Typed**bold text**`);
  await page.keyboard.press("Control+z");
  await expect(body).toHaveValue(`${savedBody} Typed`);
  await page.keyboard.press("Control+z");
  await expect(body).toHaveValue(savedBody);
});

test("the preview of a long article opens at its start", async ({ page }) => {
  const paragraphs = Array.from({ length: 60 }, (_, index) => `Paragraph ${index + 1}.`);
  await openArticle(page, paragraphs.join("\n\n"));

  await expect(page.getByText("Paragraph 60.", { exact: true })).toBeAttached();
  expect(await page.getByRole("region", { name: "Preview" }).evaluate(pane => pane.scrollTop)).toBe(0);
});

test("an offered draft outlasts a changed switch and a save", async ({ page }) => {
  await openArticle(page);
  await page.getByLabel("Body").fill("## Not saved yet");
  await expect.poll(() => keptDraft(page)).toContain("Not saved yet");
  await page.reload();
  await expect(page.getByRole("button", { name: "Restore" })).toBeVisible();

  await page.getByRole("switch", { name: "Published" }).check();
  expect(await keptDraft(page)).toContain("Not saved yet");

  const loaded = page.waitForResponse(/__data\.json/);
  await page.getByRole("button", { name: "Save" }).click();
  await loaded;
  await page.reload();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Body")).toHaveValue("## Not saved yet");
});

test("a failed delete keeps the draft, and a successful one clears it without an error", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", error => errors.push(error));
  await openArticle(page);
  await page.getByLabel("Body").fill("## Unsaved");
  await expect.poll(() => keptDraft(page)).toContain("Unsaved");

  await page.route(/\?\/delete/, route => route.abort());
  await page.locator("summary", { hasText: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete How the sand falls" }).click();
  await expect(page.getByRole("status")).toHaveClass(/error/);
  await expect(page.getByLabel("Body")).toHaveValue("## Unsaved");
  expect(await keptDraft(page)).toContain("Unsaved");

  await page.unroute(/\?\/delete/);
  await page.getByRole("button", { name: "Yes, delete How the sand falls" }).click();
  await page.waitForURL("/admin/articles");
  await page.waitForLoadState("networkidle");
  expect(await keptDraft(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("going back in the browser from one article to another shows the right text", async ({ page }) => {
  await insertArticle({ slug: "second", title: "Second article", body: "Second body" });
  await openArticle(page);
  await openEditor(page, "Second article");
  await expect(page.getByLabel("Body")).toHaveValue("Second body");

  await page.evaluate(() => history.go(-2));
  await expect(page.getByLabel("Title")).toHaveValue("How the sand falls");
  await expect(page.getByLabel("Body")).toHaveValue(savedBody);
});

test("a refused save moves focus to the title or the body, with its error as the description", async ({ page }) => {
  await openArticle(page);
  const title = page.getByLabel("Title", { exact: true });
  const body = page.getByLabel("Body");
  const savedTitle = await title.inputValue();

  await title.fill("");
  await body.fill("a".repeat(100_001));
  await page.keyboard.press("Control+s");
  await expect(title).toBeFocused();
  await expect(title).toHaveAccessibleDescription(/title/);

  await title.fill(savedTitle);
  await page.keyboard.press("Control+s");
  await expect(body).toBeFocused();
  await expect(body).toHaveAccessibleDescription(/100,000/);
  await expect(title).toHaveAccessibleDescription("");
});

test("Insert closes after use, with the cursor after what it added", async ({ page }) => {
  await openArticle(page);
  await page.getByLabel("Body").focus();
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("End");
  await page.locator("summary", { hasText: "Insert" }).click();
  await page.getByRole("button", { name: "Insert rule" }).click();

  await expect(page.getByRole("heading", { name: "Insert" })).toBeHidden();
  await expect(page.getByLabel("Body")).toBeFocused();
  await page.keyboard.type("After");
  await expect(page.getByLabel("Body")).toHaveValue("## The grid\n\n---After\n\nEach cell holds one material.");
});

test("Enter in the music search never saves, and a pick adds its tag and closes the panel", async ({ page }) => {
  const song = { kind: "track", id: "4fbvXwMTXPWaFyaMWUm9CR", name: "Cobra", artists: ["Geese"], albumName: "Getting Killed", releaseYear: 2025, coverURL: null };
  const saves: string[] = [];
  page.on("request", request => {
    if (request.method() === "POST" && request.url().includes("?/")) saves.push(request.url());
  });
  await openArticle(page);
  saves.length = 0;
  await page.route(
    url => url.pathname === "/api/admin/music",
    route => route.fulfill({ json: [song] })
  );
  await page.route("**/api/admin/markdown-preview", route => route.fulfill({ json: { html: "<p>Cobra</p>", readingMinutes: 1 } }));
  await page.getByRole("switch", { name: "Published" }).check();
  await focusBodyEnd(page);

  await page.locator("summary", { hasText: "Music" }).click();
  const searchBox = page.getByRole("searchbox", { name: "Search Spotify" });
  await expect(searchBox).toBeFocused();
  await page.keyboard.type("cobra");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Cobra" }).click();

  await expect(searchBox).toBeHidden();
  await expect(page.getByLabel("Body")).toBeFocused();
  await expect(page.getByLabel("Body")).toHaveValue(`${savedBody}\n\n<div data-spotify-track="${song.id}"></div>`);
  await expect(page.getByRole("region", { name: "Preview" }).getByText("Cobra")).toBeVisible();
  expect(saves).toEqual([]);
});

test("an unsaved slug is offered again after a reload", async ({ page }) => {
  await openArticle(page);
  await page.getByLabel("Slug").fill("falling-sand");
  await page.reload();
  await page.getByRole("button", { name: "Restore" }).click();

  await expect(page.getByLabel("Slug")).toHaveValue("falling-sand");
});

for (const size of [
  { width: 390, height: 844 },
  { width: 320, height: 640 },
]) {
  test(`at ${size.width}x${size.height} at least half the screen is for writing, and a refused title opens its pane`, async ({ page }) => {
    await openArticle(page);
    await page.setViewportSize(size);
    const box = await page.getByLabel("Body").boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(size.height / 2);

    await page.getByRole("button", { name: "Details" }).click();
    await page.getByLabel("Title", { exact: true }).fill("");
    await page.getByRole("button", { name: "Write", exact: true }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByLabel("Title", { exact: true })).toBeFocused();
  });
}
