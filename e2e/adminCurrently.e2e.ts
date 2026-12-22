import { openAdminPage, openItem } from "./adminItems";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";
import { holdPost } from "./heldResponse";

test("a failed cover search says so, and Enter in the search box doesn't save the row", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  // The search fails in the browser, so the server never asks a real source
  await page.route(
    url => url.pathname === "/api/admin/covers",
    route => route.fulfill({ status: 502 })
  );
  await openAdminPage(page, "/admin/currently");
  const row = await openItem(page, "Reading To Kill a Mockingbird", "Reading");
  const coverBefore = await row.locator('[name="imageURL"]').inputValue();

  await row.getByRole("button", { name: "Find cover" }).click();
  const search = page.getByRole("dialog");
  await expect(search.getByRole("alert")).toBeVisible();
  await search.getByLabel("Search words").press("Enter");
  await search.getByRole("button", { name: "Close" }).click();

  await expect(row.locator('[name="imageURL"]')).toHaveValue(coverBefore);
  await expect(row.getByRole("status")).toBeEmpty();
});

test("a cover that finishes copying after its dialog closed changes nothing", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  const cover = {
    title: "Piranesi",
    subtitle: null,
    maker: "Susanna Clarke",
    pageURL: "https://example.com/piranesi",
    thumbnailURL: "https://example.com/small.jpg",
    coverURL: "https://example.com/cover.jpg",
  };
  await page.route(
    url => url.pathname === "/api/admin/covers",
    route => route.fulfill({ json: [cover] })
  );
  const finishCopy = await holdPost(page, "/api/admin/covers", { url: "https://assets.e2e.invalid/piranesi.jpg" });
  await openAdminPage(page, "/admin/currently");
  const row = await openItem(page, "Reading To Kill a Mockingbird", "Reading");
  const coverBefore = await row.locator('[name="imageURL"]').inputValue();
  await row.getByRole("button", { name: "Find cover" }).click();
  const search = page.getByRole("dialog");
  await search.getByRole("button", { name: "Piranesi" }).click();
  await search.getByRole("button", { name: "Close" }).click();

  const copied = page.waitForResponse(response => response.request().method() === "POST");
  finishCopy();
  await (await copied).finished();
  // Opening the dialog again works from the row's own title, so the late copy has been dealt with by then
  await row.getByRole("button", { name: "Find cover" }).click();

  await expect(search.getByLabel("Search words")).toHaveValue("To Kill a Mockingbird");
  await expect(search.getByRole("button", { name: "Piranesi" })).toBeEnabled();
  await expect(row.getByLabel("Title", { exact: true })).toHaveValue("To Kill a Mockingbird");
  await expect(row.locator('[name="imageURL"]')).toHaveValue(coverBefore);
});
