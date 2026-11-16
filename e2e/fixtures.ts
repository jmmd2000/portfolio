import { test as base } from "@playwright/test";
import { seedDatabase } from "$lib/server/db/seed";
import { assertTestDatabase, wipeDatabase } from "$lib/server/db/wipe";
import { e2eEnvironment } from "./environment";

const blankImage = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

/**
 * A client address made from the end of the test's ID, so each test has its own address. The server's rate limits
 * are kept per address and last for the whole run, so a shared address would let one test's sign-ins lock out the next.
 */
function clientAddressFor(testID: string): string {
  const end = testID.slice(-6);
  const parts = [end.slice(0, 2), end.slice(2, 4), end.slice(4, 6)].map(part => parseInt(part, 16));
  return `10.${parts.join(".")}`;
}

/**
 * Playwright's `test`, with the e2e database wiped and seeded before every test. Each test sends its own client
 * address. Pages never reach other sites: images get a blank image and everything else is refused, so a slow or
 * broken site can't stall a test.
 */
export const test = base.extend<{ cleanDatabase: void }>({
  // Production reads the client IP from this header (see ADDRESS_HEADER in playwright.config.ts)
  extraHTTPHeaders: async ({}, use, testInfo) => {
    await use({ "x-forwarded-for": clientAddressFor(testInfo.testId) });
  },
  cleanDatabase: [
    async ({}, use) => {
      assertTestDatabase(e2eEnvironment.DATABASE_URL_TEST_E2E);
      await wipeDatabase(e2eEnvironment.DATABASE_URL_TEST_E2E);
      await seedDatabase(e2eEnvironment.DATABASE_URL_TEST_E2E);
      await use();
    },
    { auto: true },
  ],
  page: async ({ page }, use) => {
    await page.route(
      url => url.hostname !== "localhost",
      async route => {
        if (route.request().resourceType() === "image") {
          await route.fulfill({ contentType: "image/png", body: blankImage });
          return;
        }
        await route.abort();
      }
    );
    await use(page);
  },
});

export { expect } from "@playwright/test";
