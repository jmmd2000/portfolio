import type { Page } from "@playwright/test";
import { createAdminUser } from "$lib/server/auth/adminUser";
import { e2eEnvironment } from "./environment";

export const adminEmail = "james@test.com";
export const adminPassword = "test1234";

/** Adds the admin user. The database is wiped before every test, so each test that logs in calls this first */
export async function createAdmin(): Promise<void> {
  await createAdminUser(e2eEnvironment.DATABASE_URL_TEST_E2E, adminEmail, adminPassword);
}

/**
 * Submits the login form and waits for the server's answer, so the session cookie is set before the test moves on.
 * It doesn't check the result, so tests can log in with a wrong password too
 */
export async function logIn(page: Page, withPassword = adminPassword): Promise<void> {
  // A failed sign-in has shown the site's error page with nothing in the server's log, so the browser's own errors go in the test's output
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(`${error}`));
  page.on("console", message => message.type() === "error" && errors.push(message.text()));
  page.on("requestfailed", request => errors.push(`${request.url()} ${request.failure()?.errorText}`));

  try {
    await submitLogin(page, withPassword);
  } catch (error) {
    console.error("Signing in failed. The browser's errors:", errors);
    throw error;
  }
}

async function submitLogin(page: Page, password: string): Promise<void> {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(adminEmail);
  await page.getByLabel("Password").fill(password);
  const answer = page.waitForResponse(response => response.request().method() === "POST" && new URL(response.url()).pathname === "/admin/login");
  await page.getByRole("button", { name: "Log in" }).click();
  await answer;
}
