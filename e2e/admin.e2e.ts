import type { Page } from "@playwright/test";
import { z } from "zod";
import { adminEmail, adminPassword, createAdmin, logIn } from "./adminSession";
import { expect, keepOffOtherSites, test } from "./fixtures";

test.beforeEach(async () => {
  await createAdmin();
});

test("a signed-out visitor can't reach the admin, or save anything in it", async ({ page, request, baseURL }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/login");

  const response = await request.get("/api/admin/anything");
  expect(response.status()).toBe(401);

  // The origin header gets the request past SvelteKit's cross-site check, so it reaches the sign-in check
  const save = await request.post("/admin/socials?/save", { headers: { origin: baseURL ?? "" }, form: { "name-new": "Spam", "url-new": "https://example.com" }, maxRedirects: 0 });
  expect(save.status()).toBe(303);
  expect(save.headers()["location"]).toBe("/admin/login");

  for (const encoded of ["/%61dmin/profile", "/admin/%70rofile"]) {
    const answer = await request.get(encoded, { maxRedirects: 0 });
    expect(answer.status(), encoded).toBe(303);
    expect(answer.headers()["location"], encoded).toBe("/admin/login");
  }
  expect((await request.get("/api/%61dmin/images")).status()).toBe(401);
});

test("the admin can log in and out", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL("/admin/profile");

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/admin/login");
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/login");
});

test("after 5 failed logins from one IPv6 network, even the right password is refused", async ({ page }) => {
  await page.goto("/admin/login");

  for (let attempt = 0; attempt < 5; attempt++) {
    // Every attempt comes from another address in the network, which no other test uses
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `2001:db8:0:97::${attempt + 1}` });
    await page.getByLabel("Email").fill(adminEmail);
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
  }

  await page.getByLabel("Email").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL("/admin/login");
});

test("sign-in attempts sent at the same time are limited the same as ones sent one by one", async ({ request, baseURL }) => {
  /**
   * Posts to the login action the way the enhanced form does, and returns the status the action answered with.
   * The origin header gets the request past SvelteKit's cross-site check
   */
  async function signIn(password: string): Promise<number> {
    const response = await request.post("/admin/login", {
      headers: { origin: baseURL ?? "", "x-sveltekit-action": "true", accept: "application/json" },
      form: { email: adminEmail, password },
    });
    const result: unknown = await response.json();
    return z.object({ status: z.number() }).parse(result).status;
  }

  const statuses = await Promise.all(Array.from({ length: 10 }, () => signIn("wrong-password")));
  expect(statuses.filter(status => status === 429)).toHaveLength(5);

  expect(await signIn(adminPassword)).toBe(429);
});

async function changePassword(page: Page, currentPassword: string, newPassword: string): Promise<void> {
  await page.goto("/admin/password");
  await page.getByLabel("Current password").fill(currentPassword);
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("New password again").fill(newPassword);
  await page.getByRole("button", { name: "Change password" }).click();
}

test("the admin can change the password, but only with the current one", async ({ page }) => {
  await logIn(page);

  await changePassword(page, "not-the-password", "a-brand-new-password");
  await expect(page.getByLabel("Current password")).toHaveAttribute("aria-invalid", "true");

  await changePassword(page, adminPassword, "a-brand-new-password");
  await expect(page.getByRole("status")).toContainText("Password changed");

  await page.goto("/admin");
  await page.getByRole("button", { name: "Log out" }).click();
  await logIn(page, "a-brand-new-password");
  await expect(page).toHaveURL("/admin/profile");
});

test("changing the password signs out every other session", async ({ page, browser }) => {
  const otherDevice = await browser.newPage();
  await keepOffOtherSites(otherDevice);
  await logIn(page);
  await logIn(otherDevice);

  await changePassword(page, adminPassword, "a-brand-new-password");
  await expect(page.getByRole("status")).toContainText("Password changed");

  await otherDevice.goto("/admin");
  await expect(otherDevice).toHaveURL("/admin/login");
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/profile");

  await otherDevice.close();
});
