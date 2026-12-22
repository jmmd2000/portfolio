import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";
import { holdPost } from "./heldResponse";

test("the images API refuses files that aren't images, and images over 10 MB", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  await expect(page).toHaveURL("/admin/profile");
  // A browser sends its origin with every upload, and SvelteKit refuses form posts without it
  const headers = { origin: new URL(page.url()).origin };

  const notAnImage = await page.request.post("/api/admin/images", {
    headers,
    multipart: { file: { name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not really a picture") } },
  });
  expect(notAnImage.status()).toBe(415);

  const tooBig = Buffer.alloc(10 * 1024 * 1024 + 1);
  tooBig.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const overLimit = await page.request.post("/api/admin/images", { headers, multipart: { file: { name: "huge.png", mimeType: "image/png", buffer: tooBig } } });
  expect(overLimit.status()).toBe(413);
});

test("the images page says so when the storage can't be reached, instead of failing", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  await page.goto("/admin/images");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("alert")).toBeVisible();
});

test("an upload that finishes after its dialog closed leaves the field and a reopened dialog alone", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  const finishUpload = await holdPost(page, "/api/admin/images", { name: "late.gif", url: "https://assets.e2e.invalid/late.gif", size: 10 });
  await page.goto("/admin/projects");
  await page.getByLabel("Screenshot URL").fill("https://example.com/chosen.png");
  const picker = page.getByRole("dialog");
  await page.getByRole("button", { name: "Choose image" }).click();
  await picker.locator('input[type="file"]').setInputFiles({ name: "late.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
  await expect(picker.getByText("Uploading")).toBeVisible();
  await picker.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Choose image" }).click();

  finishUpload();

  await expect(picker.locator(".uploads .done")).toBeVisible();
  await expect(picker).toBeVisible();
  await expect(page.getByLabel("Screenshot URL")).toHaveValue("https://example.com/chosen.png");
});
