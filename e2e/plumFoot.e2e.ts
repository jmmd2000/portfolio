import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { setPlum, throwBall } from "./plum";

const awake = { food: 80, happiness: 80, energy: 100 };

/** Opens Projects scrolled to its foot, because she only loads once the visitor is near it */
async function openAtFoot(page: Page): Promise<void> {
  await page.goto("/projects");
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
}

function foot(page: Page) {
  return page.getByRole("region", { name: "Plum" });
}

/** Plum's place at the foot, or in her pen on Home. The one chasing the ball is hidden from screen readers, so it isn't counted */
function seatedPlum(page: Page) {
  return foot(page).getByRole("img", { name: /^Plum, (sitting|asleep)$/ });
}

function ballButton(page: Page) {
  return foot(page).getByRole("button", { name: "Throw Plum's ball" });
}

function callBackButton(page: Page) {
  return foot(page).getByRole("button", { name: "Call her back" });
}

test("from the keyboard, she leaves her place empty until she's called back, and focus stays on the button", async ({ page }) => {
  await setPlum(awake);
  await openAtFoot(page);
  await ballButton(page).press("Enter");

  await expect(callBackButton(page)).toBeFocused();
  await expect(page.locator(".plum-ball")).toBeVisible();
  await expect(seatedPlum(page)).toHaveCount(0);

  await callBackButton(page).press("Enter");
  await expect(seatedPlum(page)).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".plum-ball")).toHaveCount(0);
  await expect(ballButton(page)).toBeFocused();
});

test("out on one page, she's never on the next page twice, and she's back in her pen on Home", async ({ page }) => {
  await setPlum(awake);
  await openAtFoot(page);
  await ballButton(page).click();

  await page.getByRole("navigation").getByRole("link", { name: "CV" }).click();
  await page.waitForURL("/cv");
  await expect(callBackButton(page)).toBeVisible();
  await expect(page.locator(".plum-ball")).toBeVisible();
  await expect(seatedPlum(page)).toHaveCount(0);

  await page.getByRole("banner").getByRole("link", { name: "James Doyle" }).click();
  await page.waitForURL("/");
  await expect(seatedPlum(page)).toHaveCount(1);
  await expect(page.locator(".plum-ball")).toHaveCount(0);
});

test("asleep at the foot, pressing her ball wakes her, and a throw counts towards the total on Home", async ({ page }) => {
  await setPlum({ ...awake, energy: 10, asleep: true });
  await openAtFoot(page);
  await expect(foot(page).getByRole("img", { name: "Plum, asleep" })).toBeVisible();

  await ballButton(page).click();
  await expect(page.locator(".plum-ball")).toBeVisible();
  const counted = page.waitForResponse("**/api/plum/throws");
  await throwBall(page);
  expect((await counted).status()).toBe(200);

  await page.goto("/");
  await expect(foot(page).getByRole("button", { name: "Throw her ball" })).toContainText(/\b1\b/);
  await expect(foot(page).getByRole("img", { name: "Plum, sitting" })).toBeVisible();
});

test("she's asleep with no ball when her data can't be read", async ({ page }) => {
  await page.route("**/api/plum", route => route.fulfill({ status: 500 }));
  await openAtFoot(page);

  await expect(foot(page).getByRole("img", { name: "Plum, asleep" })).toBeVisible();
  await expect(foot(page).getByRole("img", { name: "Plum's ball" })).toHaveCount(0);
  await expect(foot(page).getByRole("button")).toHaveCount(0);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("her ball is a picture at the foot, so she can't be let out", async ({ page }) => {
    await setPlum(awake);
    await openAtFoot(page);

    await expect(foot(page).getByRole("img", { name: "Plum, sitting" })).toBeVisible();
    await expect(foot(page).getByRole("img", { name: "Plum's ball" })).toBeVisible();
    await expect(foot(page).getByRole("button")).toHaveCount(0);
  });
});
