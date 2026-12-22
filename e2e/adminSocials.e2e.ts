import type { Page } from "@playwright/test";
import { openAdminPage } from "./adminItems";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await createAdmin();
  await logIn(page);
  await openAdminPage(page, "/admin/socials");
});

function link(page: Page, name: string) {
  return page.getByRole("main").getByRole("listitem", { name, exact: true });
}

async function deleteLink(page: Page, name: string): Promise<void> {
  await link(page, name).locator("summary").click();
  await page.getByRole("button", { name: `Yes, delete ${name}` }).click();
  await expect(link(page, name)).toHaveCount(0);
}

test("one save stores every changed link and a new one, and nothing when one is wrong", async ({ page }) => {
  await link(page, "GitHub").getByLabel("Name").fill("Code");
  await page.getByRole("link", { name: "Add link" }).click();
  const added = link(page, "New link");
  await expect(added.getByLabel("Name")).toBeFocused();
  await added.getByLabel("Name").fill("Mastodon");
  await added.getByLabel("Address").fill("mastodon.social/@james");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(added.getByLabel("Address")).toBeFocused();
  await expect(added.getByLabel("Address")).toHaveAttribute("aria-invalid", "true");
  await expect(link(page, "GitHub")).toBeVisible();

  await added.getByLabel("Address").fill("https://mastodon.social/@james");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(link(page, "Mastodon")).toBeVisible();
  await expect(link(page, "Code")).toBeVisible();
  await expect(added).toHaveCount(0);
});

test("moving and deleting links keeps the unsaved text of the others", async ({ page }) => {
  await link(page, "LinkedIn").getByLabel("Name").fill("Not saved yet");
  await page.getByRole("button", { name: "Move LinkedIn up" }).click();
  await expect(page.getByRole("button", { name: "Move LinkedIn up" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Move LinkedIn down" })).toBeFocused();
  await expect(link(page, "LinkedIn").getByLabel("Name")).toHaveValue("Not saved yet");

  // Its own unsaved text goes with it
  await link(page, "GitHub").getByLabel("Name").fill("Goes with its link");
  await deleteLink(page, "GitHub");
  await expect(link(page, "Deleted link")).toHaveCount(0);
  await expect(link(page, "Email").locator("summary")).toBeFocused();
  await expect(link(page, "LinkedIn").getByLabel("Name")).toHaveValue("Not saved yet");
});

test("a link deleted in another tab keeps its unsaved text and isn't added again without any", async ({ page, context }) => {
  const otherTab = await context.newPage();
  await openAdminPage(otherTab, "/admin/socials");
  await deleteLink(otherTab, "GitHub");
  await deleteLink(otherTab, "Email");
  await otherTab.close();

  await link(page, "GitHub").getByLabel("Name").fill("Code");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(link(page, "Email")).toHaveCount(0);
  await expect(link(page, "Deleted link").getByLabel("Name")).toHaveValue("Code");
  await expect(link(page, "Deleted link").getByLabel("Address")).not.toHaveValue("");

  await page.getByRole("button", { name: "Save" }).click();
  await expect(link(page, "Code")).toBeVisible();
  await expect(link(page, "Email")).toHaveCount(0);
});
