import type { Locator, Page } from "@playwright/test";

/** Opens an item on an admin list page by its row, and returns its form */
export async function openItem(page: Page, row: string, form = row): Promise<Locator> {
  await page.getByRole("main").getByRole("link", { name: row }).click();
  return itemForm(page, form);
}

/** Opens the form a Currently row is typed in, from its search */
export async function typeItIn(page: Page, form: string): Promise<Locator> {
  await page.getByRole("link", { name: "Type it in" }).click();
  return itemForm(page, form);
}

export function itemForm(page: Page, name: string): Locator {
  return page.getByRole("form", { name, exact: true });
}

/** Goes to an admin page and waits for its script, so typing and clicks reach it */
export async function openAdminPage(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}
