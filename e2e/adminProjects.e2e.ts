import type { Page } from "@playwright/test";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";

/** Changes the picture's address, which only shows without scripts, the way the image picker does */
async function typePicture(page: Page, address: string): Promise<void> {
  await page.locator('[name="imageURL"]').evaluate((input: HTMLInputElement, value) => {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, address);
}

test("without JavaScript, a failed save keeps what was typed, including the checkboxes", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  // Block the app's JavaScript, so the page comes back from the server and has to fill the form itself
  await page.route("**/_app/**/*.js", route => route.abort());
  await page.goto("/admin/projects");
  await page.getByRole("link", { name: "SandSim" }).click();

  await page.getByLabel("Link text").fill("");
  await page.getByLabel("On the CV").check();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByLabel("Link text")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("On the CV")).toBeChecked();
  await expect(page.getByLabel("Live link", { exact: true })).toHaveValue("https://sandsim.jamesmddoyle.com/");
});

test("the preview shows a working picture after an address that failed", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  await page.route("https://example.com/broken.png", route => route.abort());
  await page.goto("/admin/projects");
  await page.getByRole("link", { name: "SandSim" }).click();
  await page.waitForURL(/\/admin\/projects\/\d+$/);
  await page.waitForLoadState("networkidle");
  const picture = page.getByRole("img", { name: "Screenshot of SandSim" });

  await typePicture(page, "https://example.com/broken.png");
  await expect(picture).toHaveCount(0);
  await typePicture(page, "https://example.com/working.png");

  await expect(picture).toHaveAttribute("src", "https://example.com/working.png");
});
