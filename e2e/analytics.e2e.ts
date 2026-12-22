import type { Page } from "@playwright/test";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";

function analyticsDisabled(page: Page): Promise<string | null> {
  return page.evaluate(() => localStorage.getItem("umami.disabled"));
}

test("opening the login page keeps a visitor's visits counted, and signing in stops the admin's", async ({ page }) => {
  await createAdmin();
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle");
  expect(await analyticsDisabled(page)).toBeNull();

  await logIn(page);
  await expect(page.getByRole("navigation", { name: "Admin" })).toBeVisible();
  await expect.poll(() => analyticsDisabled(page)).toBe("1");
});
