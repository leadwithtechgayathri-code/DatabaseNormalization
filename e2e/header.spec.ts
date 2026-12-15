import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("header shows the author's LinkedIn link top-right on every page", async ({ page }) => {
  for (const path of ["/", "/learn", "/playground", "/challenges", "/glossary"]) {
    await page.goto(path);
    const link = page.getByRole("link", { name: "Gayathridevi M on LinkedIn (opens in new tab)" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});

test("theme toggle switches and persists", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  await page.getByRole("button", { name: /Switch to (dark|light) theme/ }).click();
  await expect(html).not.toHaveAttribute("data-theme", before!);
  await page.reload();
  await expect(html).not.toHaveAttribute("data-theme", before!);
});

test("home page has no axe violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
