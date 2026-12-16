import { expect, test } from "@playwright/test";
import { challenges } from "../content/challenges/data";

test.describe("challenges", () => {
  test.skip(({ isMobile }) => !!isMobile, "Desktop only: the pages run on mobile in a11y.");

  test("solving one marks it solved in the list", async ({ page }) => {
    await page.goto("/challenges/nf-orders-1nf");
    await page.getByRole("radio", { name: "2NF", exact: true }).check();
    await page.getByRole("button", { name: "Check answer" }).click();
    await expect(page.getByText(/^Not quite/)).toBeVisible();
    await page.getByRole("radio", { name: "1NF", exact: true }).check();
    await page.getByRole("button", { name: "Check answer" }).click();
    await expect(page.getByText(/^Right/)).toBeVisible();
    await page.goto("/challenges");
    await expect(page.getByText(`of ${challenges.length} solved`)).toContainText("1 of");
    await page.getByLabel("Level").selectOption("hard");
    await expect(page.getByText(/^Showing \d+ of/)).toHaveText(
      `Showing ${challenges.filter((c) => c.level === "hard").length} of ${challenges.length}.`,
    );
  });

  // Every challenge: open it, show the worked solution, fail on any page or console error.
  for (const c of challenges) {
    test(`worked solution: ${c.id}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.goto(`/challenges/${c.id}`);
      await page.getByRole("button", { name: "Show worked solution" }).click();
      await expect(
        page.getByRole("region", { name: "Worked solution" }).getByText("Answer", { exact: true }),
      ).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});
