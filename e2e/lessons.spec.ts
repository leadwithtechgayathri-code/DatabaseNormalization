import { expect, test } from "@playwright/test";
import { course } from "../content/course";

// Every live lesson: open it, click through every screen, and fail on any page or console error.
const lessons = course.filter((m) => m.available).flatMap((m) => m.lessons);

test.describe("lesson click-through", () => {
  test.skip(({ isMobile }) => !!isMobile, "Desktop only: the same pages run on mobile in a11y.");

  for (const l of lessons) {
    test(`${l.id} ${l.title}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.goto(`/learn/${l.module}/${l.lesson}`);
      const progress = page.getByRole("progressbar", { name: "Lesson progress" });
      const total = Number(await progress.getAttribute("aria-valuemax"));
      for (let i = 1; i < total; i++) {
        await page
          .getByRole("navigation", { name: "Lesson screens" })
          .getByRole("button", { name: /^Next:/ })
          .click();
        await expect(progress).toHaveAttribute("aria-valuenow", String(i + 1));
      }
      await expect(page.getByText("Completed", { exact: true })).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});
