import type { Page, Route } from "@playwright/test";
import { itemForm, openAdminPage, openItem, typeItIn } from "./adminItems";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await createAdmin();
  await logIn(page);
});

/** Holds the page's next post to an action until the returned function is called */
async function holdAction(page: Page, action: string): Promise<() => void> {
  let release = (): void => {};
  const held = new Promise<void>(resolve => (release = resolve));
  await page.route(
    url => url.search.startsWith(`?/${action}`),
    async route => {
      await held;
      await route.continue();
    }
  );
  return release;
}

for (const failure of ["lost connection", "expired session", "server error"] as const) {
  test(`a save that fails on a ${failure} keeps the text of every item, and can be sent again`, async ({ page }) => {
    await openAdminPage(page, "/admin/cv");
    const skills = await openItem(page, "Frontend");
    await skills.getByLabel("Skills").fill("Not saved yet");
    const job = await openItem(page, "Software Engineer Ericsson", "Software Engineer");
    await job.getByLabel("Location").fill("Cork");

    const failPost = (route: Route) => (failure === "lost connection" ? route.abort() : route.fulfill({ status: 500, body: "Broken" }));
    const cookies = await page.context().cookies();
    if (failure === "expired session") await page.context().clearCookies();
    else await page.route(/\?\/updateJob/, failPost);
    await job.getByRole("button", { name: "Save" }).click();

    await expect(job.getByRole("status")).toHaveClass(/error/);
    await expect(job.getByLabel("Location")).toHaveValue("Cork");

    await page.unroute(/\?\/updateJob/, failPost);
    await page.context().addCookies(cookies);
    await job.getByRole("button", { name: "Save" }).click();

    await expect(job.getByLabel("Discard unsaved changes")).toHaveCount(0);
    await expect(job.getByRole("status")).not.toHaveClass(/error/);
    await openItem(page, "Frontend");
    await expect(skills.getByLabel("Skills")).toHaveValue("Not saved yet");
  });
}

test("unsaved text in a saved item and a new one is still there after choosing another item", async ({ page }) => {
  await openAdminPage(page, "/admin/cv");
  const job = itemForm(page, "Software Engineer");
  await job.getByLabel("Location").fill("Cork");
  const newJob = await openItem(page, "Add job", "New job");
  await newJob.getByLabel("Title").fill("Not saved yet");

  await openItem(page, "Software Engineer Ericsson", "Software Engineer");
  await expect(job.getByLabel("Location")).toHaveValue("Cork");
  await openItem(page, "Add job", "New job");
  await expect(newJob.getByLabel("Title")).toHaveValue("Not saved yet");
});

for (const leave of ["a reload", "another admin page", "the back button", "a closed tab"] as const) {
  test(`unsaved text is still there after ${leave}`, async ({ page, context }) => {
    await openAdminPage(page, "/admin/profile");
    await openAdminPage(page, "/admin/cv");
    const job = await openItem(page, "Front-End Developer Intern", "Front-End Developer Intern");
    await job.getByLabel("Location").fill("Cork");
    const address = page.url();

    let returned = page;
    if (leave === "a reload") {
      await page.reload();
    } else if (leave === "a closed tab") {
      returned = await context.newPage();
      await page.close();
      await returned.goto(address);
    } else if (leave === "another admin page") {
      await page.getByRole("link", { name: "Profile" }).click();
      await page.waitForURL("/admin/profile");
      await page.goto(address);
    } else {
      await page.evaluate(() => history.go(-2));
      await page.waitForURL("/admin/profile");
      await page.evaluate(() => history.go(2));
    }

    await expect(itemForm(returned, "Front-End Developer Intern").getByLabel("Location")).toHaveValue("Cork");
  });
}

test("text typed before the page's script starts is kept", async ({ page }) => {
  let startScripts = (): void => {};
  const held = new Promise<void>(resolve => (startScripts = resolve));
  await page.route("**/_app/**/*.js", async route => {
    await held;
    await route.continue();
  });
  await page.goto("/admin/cv", { waitUntil: "commit" });
  const job = itemForm(page, "Software Engineer");
  await job.getByLabel("Location").fill("Cork");
  startScripts();

  await expect(job.getByLabel("Discard unsaved changes").first()).toBeVisible();
  await expect(job.getByLabel("Location")).toHaveValue("Cork");
});

test("text typed while the form is saving is kept, unsaved", async ({ page }) => {
  await openAdminPage(page, "/admin/cv");
  const job = itemForm(page, "Software Engineer");
  const release = await holdAction(page, "updateJob");
  await job.getByLabel("Location").fill("Cork ");
  await job.getByLabel("Company").fill("Ericsson AB ");
  await job.getByRole("button", { name: "Save" }).click();
  await job.getByLabel("Location").fill("Cork, Ireland");
  const loaded = page.waitForResponse(/__data\.json/);
  release();
  await loaded;

  // The server trims the company, which shows that the saved text has arrived
  await expect(job.getByLabel("Company")).toHaveValue("Ericsson AB");
  await expect(job.getByLabel("Location")).toHaveValue("Cork, Ireland");
  await page.reload();
  await expect(job.getByLabel("Company")).toHaveValue("Ericsson AB");
  await expect(job.getByLabel("Location")).toHaveValue("Cork, Ireland");
});

test("choosing another item during a save stores the first item's text and leaves the second one alone", async ({ page }) => {
  await openAdminPage(page, "/admin/cv");
  const job = itemForm(page, "Software Engineer");
  const release = await holdAction(page, "updateJob");
  await job.getByLabel("Location").fill("Cork ");
  await job.getByRole("button", { name: "Save" }).click();
  const intern = await openItem(page, "Front-End Developer Intern", "Front-End Developer Intern");
  await intern.getByLabel("Location").fill("Not saved yet");
  const loaded = page.waitForResponse(/__data\.json/);
  release();
  await loaded;

  await expect(page.getByRole("link", { name: "Software Engineer Ericsson", exact: true })).toBeVisible();
  await expect(intern.getByLabel("Location")).toHaveValue("Not saved yet");
  await openItem(page, "Software Engineer Ericsson", "Software Engineer");
  await expect(job.getByLabel("Location")).toHaveValue("Cork");
  await expect(job.getByLabel("Discard unsaved changes")).toHaveCount(0);
});

test("an item deleted in another tab keeps its unsaved text, and saving adds it again", async ({ page, context }) => {
  await openAdminPage(page, "/admin/currently");
  await openItem(page, "Watching Breaking Bad");
  const row = await typeItIn(page, "Watching");
  await row.getByLabel("Title").fill("Better Call Saul");

  const otherTab = await context.newPage();
  await openAdminPage(otherTab, "/admin/currently");
  const otherRow = await openItem(otherTab, "Watching Breaking Bad", "Watching row");
  await otherRow.getByLabel("Delete Breaking Bad").first().click();
  await otherRow.getByRole("button", { name: "Yes, delete Breaking Bad" }).click();
  await expect(otherTab.getByRole("link", { name: "Breaking Bad" })).toHaveCount(0);
  await otherTab.close();

  await row.getByRole("button", { name: "Save" }).click();
  const gone = itemForm(page, "New row");
  await expect(gone.getByRole("status")).toHaveClass(/error/);
  await expect(gone.getByLabel("Title")).toHaveValue("Better Call Saul");
  await gone.getByRole("button", { name: "Add" }).click();

  await expect(page.getByRole("link", { name: "Watching Better Call Saul" })).toBeVisible();
});

test("putting text back as it was leaves nothing unsaved, and so does Discard", async ({ page }) => {
  await openAdminPage(page, "/admin/cv");
  const job = itemForm(page, "Software Engineer");
  const location = job.getByLabel("Location");
  const discard = job.getByLabel("Discard unsaved changes").first();
  const saved = await location.inputValue();

  await location.fill("Cork");
  await expect(discard).toBeVisible();
  await location.fill(saved);
  await expect(discard).toHaveCount(0);

  await location.fill("Cork");
  await discard.click();
  await job.getByRole("button", { name: "Yes, discard unsaved changes" }).click();
  await expect(location).toHaveValue(saved);
  await expect(job.getByRole("button", { name: "Save" })).toBeFocused();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(location).toHaveValue(saved);
});

test("a refused save moves focus to its first error, and keeps its text", async ({ page }) => {
  await openAdminPage(page, "/admin/cv");
  const job = itemForm(page, "Software Engineer");
  await job.getByLabel("Website").fill("https:/ericsson.com");
  await job.getByLabel("Finished").fill("soon");
  await job.getByRole("button", { name: "Save" }).click();

  await expect(job.getByRole("status")).toHaveClass(/error/);
  await expect(job.getByLabel("Website")).toBeFocused();
  await expect(job.getByLabel("Website")).toHaveAccessibleDescription(/https/);
  await expect(job.getByLabel("Website")).toHaveValue("https:/ericsson.com");
  await expect(job.getByLabel("Finished")).toHaveValue("soon");
});

test("a missing logo is reported on the button that chooses one", async ({ page }) => {
  await openAdminPage(page, "/admin/cv?item=job-new");
  const job = itemForm(page, "New job");
  await job.getByRole("button", { name: "Add" }).click();

  await expect(job.getByRole("button", { name: "Choose logo" })).toBeFocused();
  await expect(job.getByRole("button", { name: "Choose logo" })).toHaveAccessibleDescription(/logo/);
});

test("a move and a delete keep unsaved text, and focus in the list", async ({ page }) => {
  await openAdminPage(page, "/admin/currently");
  await openItem(page, "Reading To Kill a Mockingbird");
  const reading = await typeItIn(page, "Reading");
  await reading.getByLabel("Title").fill("Not saved yet");

  // The open row itself moves
  await page.getByRole("button", { name: "Move To Kill a Mockingbird up" }).click();
  await expect(page.getByRole("button", { name: "Move To Kill a Mockingbird down" })).toBeEnabled();
  await expect(reading.getByLabel("Title")).toHaveValue("Not saved yet");

  const up = page.getByRole("button", { name: "Move Fallout 4 up" });
  const down = page.getByRole("button", { name: "Move Fallout 4 down" });
  await up.focus();
  await page.keyboard.press("Enter");
  await expect(up).toBeDisabled();
  await expect(down).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(up).toBeEnabled();
  await expect(down).toBeFocused();

  const watching = await openItem(page, "Watching Breaking Bad", "Watching row");
  await watching.getByLabel("Delete Breaking Bad").first().click();
  await watching.getByRole("button", { name: "Yes, delete Breaking Bad" }).click();
  await expect(page.getByRole("link", { name: "Breaking Bad" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Reading To Kill a Mockingbird" })).toBeFocused();
  await typeItIn(page, "Reading");
  await expect(reading.getByLabel("Title")).toHaveValue("Not saved yet");
});

for (const width of [1440, 320]) {
  test(`the delete question moves and covers nothing at ${width}px, and Escape closes it`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openAdminPage(page, "/admin/cv");
    const course = await openItem(page, "BSc Computer Science", "BSc Computer Science & Software Engineering");
    const controls = page.getByRole("main").locator("a, input, textarea, button, summary, [role=status]").filter({ visible: true });
    const boxes = () => controls.evaluateAll(elements => elements.filter(element => !element.closest(".question")).map(element => element.getBoundingClientRect().toJSON()));

    const ask = course.getByLabel("Delete BSc").first();
    await ask.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const before = await boxes();
    await ask.click();
    const question = course.locator("details[open] .question");
    await expect(question).toBeVisible();
    expect(await boxes()).toEqual(before);

    const area = await question.boundingBox();
    if (!area) throw new Error("The question has no box");
    expect(before.filter(box => box.bottom > area.y && box.top < area.y + area.height && box.right > area.x && box.left < area.x + area.width)).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(question).toBeHidden();
    await expect(ask).toBeFocused();
  });
}

test("on a phone the form opens on its own at its top, and going back returns to the same place in the list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await openAdminPage(page, "/admin/cv");
  await expect(itemForm(page, "Software Engineer")).toBeHidden();
  const row = page.getByRole("link", { name: "QQI Level 5" });
  await row.scrollIntoViewIfNeeded();
  const scrollBefore = await page.evaluate(() => window.scrollY);

  for (const goBack of ["link", "browser"] as const) {
    await row.click();
    await expect(row).toBeHidden();
    const back = page.getByRole("region", { name: "Edit" }).getByRole("link", { name: "CV" });
    await expect(back).toBeInViewport();
    await expect(page.getByRole("heading", { name: "QQI Level 5" })).toBeFocused();

    if (goBack === "link") await back.click();
    else await page.goBack();
    await expect(row).toBeFocused();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrollBefore)).toBeLessThan(2);
  }
});
