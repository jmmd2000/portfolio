import { itemForm, openItem } from "./adminItems";
import { createAdmin, logIn } from "./adminSession";
import { expect, test } from "./fixtures";

test("without JavaScript, an item can be chosen, and a failed save shows its text and error again", async ({ page }) => {
  await createAdmin();
  await logIn(page);
  // Block the app's JavaScript, so the form submits as plain HTML
  await page.route("**/_app/**/*.js", route => route.abort());
  await page.goto("/admin/cv");

  const job = await openItem(page, "Front-End Developer Intern", "Front-End Developer Intern");
  await job.getByLabel("Finished").fill("January 2020");
  await job.getByRole("button", { name: "Save" }).click();

  await expect(job.getByLabel("Finished")).toHaveAttribute("aria-invalid", "true");
  await expect(job.getByLabel("Finished")).toHaveValue("January 2020");
  await expect(itemForm(page, "Software Engineer")).toHaveCount(0);
});
