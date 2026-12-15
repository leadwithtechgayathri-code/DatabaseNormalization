import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = ["/", "/learn", "/glossary", "/learn/0/2", "/learn/2/5", "/learn/4/3", "/playground"];

for (const path of pages) {
  for (const theme of ["light", "dark"] as const) {
    test(`${path} has no axe violations (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem(
          "normlab:v1",
          JSON.stringify({ state: { theme: t, reduceMotion: true }, version: 0 }),
        );
      }, theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const results = await new AxeBuilder({ page }).analyze();
      const summary = results.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
      );
      expect(summary).toEqual([]);
    });
  }
}
