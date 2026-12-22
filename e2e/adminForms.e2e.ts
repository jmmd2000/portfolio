import type { Locator, Page, Route } from "@playwright/test";
import { openFold } from "./adminFold";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";

const jobName = "Software Engineer at Ericsson";

test.beforeEach(async ({ page }) => {
  await createAdmin();
  await logIn(page);
});

/** Opens a fold and returns its form */
async function openForm(page: Page, name: string): Promise<Locator> {
  await openFold(page, name);
  return page.getByRole("group", { name, exact: true });
}

function listRow(page: Page, name: string): Locator {
  return page.getByRole("listitem").filter({ hasText: name });
}

for (const failure of ["lost connection", "expired session"] as const) {
  test(`a save that fails on a ${failure} leaves the page as it was, and can be sent again`, async ({ page }) => {
    await page.goto("/admin/cv");
    const job = await openForm(page, jobName);
    await job.getByLabel("Location").fill("Cork");
    const skills = await openForm(page, "Frontend");
    await skills.getByLabel("Skills").fill("Not saved yet");

    const abortPost = (route: Route) => route.abort();
    const cookies = await page.context().cookies();
    if (failure === "lost connection") await page.route(/\?\/updateJob/, abortPost);
    else await page.context().clearCookies();
    await job.getByRole("button", { name: "Save" }).click();

    await expect(job.getByRole("alert")).toBeVisible();
    await expect(job.getByLabel("Location")).toHaveValue("Cork");

    await page.unroute(/\?\/updateJob/, abortPost);
    await page.context().addCookies(cookies);
    await job.getByRole("button", { name: "Save" }).click();

    await expect(job.getByRole("status")).toBeVisible();
    await expect(job.getByRole("alert")).toHaveCount(0);
    await expect(skills.getByLabel("Skills")).toBeVisible();
    await expect(skills.getByLabel("Skills")).toHaveValue("Not saved yet");
  });
}

test("a refused save moves focus to its first error, and keeps its text and errors when another row saves", async ({ page }) => {
  await page.goto("/admin/cv");
  const job = await openForm(page, jobName);
  await job.getByLabel("Company website").fill("https:/ericsson.com");
  await job.getByLabel("Finished").fill("July");
  await job.getByRole("button", { name: "Save" }).click();

  await expect(job.getByRole("alert")).toBeVisible();
  await expect(job.getByLabel("Company website")).toBeFocused();
  await expect(job.getByLabel("Company website")).toHaveAccessibleDescription(/https/);

  const skills = await openForm(page, "Frontend");
  await skills.getByRole("button", { name: "Save" }).click();
  await expect(skills.getByRole("status")).toBeVisible();

  await expect(job.getByLabel("Company website")).toHaveValue("https:/ericsson.com");
  await expect(job.getByLabel("Company website")).toHaveAttribute("aria-invalid", "true");
  await expect(job.getByLabel("Finished")).toHaveValue("July");
});

test("a move and a delete keep the other rows' text, and focus in the list", async ({ page }) => {
  await page.goto("/admin/currently");
  const reading = await openForm(page, "Reading: To Kill a Mockingbird");
  await reading.getByLabel("Title", { exact: true }).fill("Not saved yet");
  const playing = listRow(page, "Playing: Fallout 4");

  await playing.getByRole("button", { name: "Move up" }).focus();
  await page.keyboard.press("Enter");
  await expect(playing.getByRole("button", { name: "Move up" })).toBeDisabled();
  await expect(playing.getByRole("button", { name: "Move down" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(playing.getByRole("button", { name: "Move up" })).toBeEnabled();
  await expect(playing.getByRole("button", { name: "Move down" })).toBeFocused();

  const watching = listRow(page, "Watching: Breaking Bad");
  await watching.locator("summary", { hasText: "Delete" }).click();
  await watching.getByRole("button", { name: "Delete Breaking Bad" }).click();
  await expect(watching).toHaveCount(0);

  await expect(page.locator("summary", { hasText: "Reading: To Kill a Mockingbird" })).toBeFocused();
  await expect(reading.getByLabel("Title", { exact: true })).toBeVisible();
  await expect(reading.getByLabel("Title", { exact: true })).toHaveValue("Not saved yet");
});

test("on a phone, the saved message is on screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/cv");
  const job = await openForm(page, jobName);
  await job.getByRole("button", { name: "Save" }).click();

  await expect(job.getByRole("status")).toBeInViewport({ ratio: 1 });
});
