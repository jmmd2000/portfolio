import type { Page } from "@playwright/test";
import { openAdminPage, openItem } from "./adminItems";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";

async function hideRow(page: Page, label: string): Promise<void> {
  const row = await openItem(page, label, label);
  await row.getByLabel("Shown on Home").uncheck();
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: `${label}, hidden` })).toBeVisible();
}

test("the Currently section is hidden when no rows are shown", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  await openAdminPage(page, "/admin/currently");
  for (const label of ["Listening", "Playing", "Watching", "Reading"]) {
    await hideRow(page, label);
  }

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Currently" })).toHaveCount(0);
});
