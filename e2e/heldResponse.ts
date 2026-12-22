import type { Page } from "@playwright/test";

/** Answers the page's POSTs to an address with `json`, but only once the returned function is called */
export async function holdPost(page: Page, pathname: string, json: unknown): Promise<() => void> {
  let release = (): void => {};
  const held = new Promise<void>(resolve => (release = resolve));
  await page.route(
    url => url.pathname === pathname,
    async route => {
      if (route.request().method() !== "POST") {
        await route.fallback();
        return;
      }
      await held;
      await route.fulfill({ json });
    }
  );
  return release;
}
