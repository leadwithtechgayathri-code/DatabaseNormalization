import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = [
  "/",
  "/learn",
  "/glossary",
  "/learn/0/2",
  "/learn/2/5",
  "/learn/4/3",
  "/learn/5/2",
  "/learn/8/3",
  "/learn/9/1",
  "/learn/9/2",
  "/learn/10/1",
  "/learn/11/1",
  "/learn/11/3",
  "/learn/12/1",
  "/playground",
  "/challenges",
  // Developer gallery: every interactive component (dev server only).
  "/dev/components",
];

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
      // Reduce motion still fades screens in; measure contrast only once fades are done.
      await page.waitForFunction(() =>
        document.getAnimations().every((a) => a.playState !== "running"),
      );
      await page.waitForTimeout(300);
      const results = await new AxeBuilder({ page }).analyze();
      const summary = results.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
      );
      expect(summary).toEqual([]);
    });
  }
}

test("NF detector: a finished 3NF fix has no axe violations", async ({ page }) => {
  await page.goto("/dev/components");
  await page.getByLabel("Table to check").selectOption("orders1NF");
  await page.getByRole("button", { name: "to 3NF" }).click();
  const player = page.getByRole("group", { name: /Fixing Orders1NF to 3NF/ });
  const next = player.getByRole("button", { name: "Next step" });
  while (await next.isEnabled()) await next.click();
  await expect(player.getByText("Lossless ✓")).toBeVisible();
  const results = await new AxeBuilder({ page }).include("section[aria-label^='Fix ']").analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
  ).toEqual([]);
});

for (const theme of ["light", "dark"] as const) {
  test(`SQL console results and chase end have no axe violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => {
      localStorage.setItem(
        "normlab:v1",
        JSON.stringify({ state: { theme: t, reduceMotion: true }, version: 0 }),
      );
    }, theme);
    await page.goto("/dev/components");
    const sql = page.getByRole("region", { name: "SQL console" });
    await expect(sql.getByText("SQLite is ready")).toBeVisible({ timeout: 30_000 });
    await sql.getByRole("button", { name: "Run join to rebuild original" }).click();
    await expect(sql.getByText("6 invented rows")).toBeVisible();
    const chase = page.getByRole("group", { name: /Lossless-join test for FebOrders/ }).first();
    await chase.getByRole("button", { name: "Next step" }).click();
    await expect(chase.getByText("Lossy ✗")).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
      ),
    ).toEqual([]);
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`4NF fix and join pairs have no axe violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => {
      localStorage.setItem(
        "normlab:v1",
        JSON.stringify({ state: { theme: t, reduceMotion: true }, version: 0 }),
      );
    }, theme);
    await page.goto("/learn/10/2");
    await page.getByRole("button", { name: /^Next:/ }).click();
    await page.getByRole("button", { name: "to 4NF" }).click();
    await expect(page.getByRole("region", { name: /Fix ProductVariants to 4NF/ })).toBeVisible();
    const fix = await new AxeBuilder({ page }).analyze();
    expect(
      fix.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
    ).toEqual([]);
    await page.goto("/learn/10/3");
    await page.getByRole("button", { name: /^Next:/ }).click();
    await page.getByRole("button", { name: "Join all three" }).click();
    await expect(page.getByText("Exactly the original rows")).toBeVisible();
    const joins = await new AxeBuilder({ page }).analyze();
    expect(
      joins.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
    ).toEqual([]);
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`stale totals and trigger console have no axe violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => {
      localStorage.setItem(
        "normlab:v1",
        JSON.stringify({ state: { theme: t, reduceMotion: true }, version: 0 }),
      );
    }, theme);
    const clean = async () => {
      const r = await new AxeBuilder({ page }).analyze();
      expect(
        r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
      ).toEqual([]);
    };
    await page.goto("/learn/11/2");
    await page.getByRole("button", { name: /^Next:/ }).click();
    await page.getByRole("button", { name: "One more P2 in O101" }).click();
    await clean();
    const buy = page.getByRole("button", { name: "Buy 2 more notebooks in O101" });
    for (let i = 0; i < 4 && !(await buy.isVisible()); i++) {
      await page.getByRole("button", { name: /^Next:/ }).click();
    }
    await buy.click();
    await expect(page.getByText("Result (1 row)")).toBeVisible({ timeout: 15000 });
    await clean();
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`capstone screens and certificate have no axe violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => {
      localStorage.setItem(
        "normlab:v1",
        JSON.stringify({ state: { theme: t, reduceMotion: true }, version: 0 }),
      );
    }, theme);
    const clean = async (where: string) => {
      const r = await new AxeBuilder({ page }).analyze();
      expect(
        r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
        where,
      ).toEqual([]);
    };
    const goTo = async (title: string) => {
      const heading = page.getByRole("heading", { name: title, exact: true });
      for (let i = 0; i < 20 && !(await heading.isVisible()); i++) {
        await page
          .getByRole("navigation", { name: "Lesson screens" })
          .getByRole("button", { name: /^Next:/ })
          .click();
      }
      await expect(heading).toBeVisible();
    };
    await page.goto("/learn/12/1");
    for (const title of [
      "How much repeats?",
      "Which normal form?",
      "Cause the anomalies",
      "Normalize it",
      "Check the result",
    ]) {
      await goTo(title);
      await clean(title);
    }
    await goTo("Build it in SQL");
    await page.getByRole("button", { name: "Compare row counts" }).click();
    await expect(page.getByRole("cell", { name: "Rebuilt by the join" })).toBeVisible({
      timeout: 15000,
    });
    await clean("SQL");
    await page.goto("/learn/12/2");
    await goTo("Your progress");
    await clean("progress");
    await goTo("Your certificate");
    await page.getByLabel("Your name, as it should appear").fill("Test Learner");
    await expect(page.getByRole("region", { name: "Certificate of completion" })).toContainText(
      "Test Learner",
    );
    await clean("certificate");
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`a challenge with feedback and solution has no axe violations (${theme})`, async ({
    page,
  }) => {
    await page.addInitScript((t) => {
      localStorage.setItem(
        "normlab:v1",
        JSON.stringify({ state: { theme: t, reduceMotion: true }, version: 0 }),
      );
    }, theme);
    for (const id of ["keys-reviews", "decompose-orders-3nf"]) {
      await page.goto(`/challenges/${id}`);
      if (id === "keys-reviews") {
        await page.getByRole("button", { name: "ReviewID", exact: true }).click();
        await page.getByRole("button", { name: /^Add key/ }).click();
      } else {
        await page.getByLabel(/^Your tables/).fill("Orders(OrderID, OrderDate)");
      }
      await page.getByRole("button", { name: "Check answer" }).click();
      await expect(page.getByText(/^Not quite/)).toBeVisible();
      await page.getByRole("button", { name: "Show worked solution" }).click();
      const r = await new AxeBuilder({ page }).analyze();
      expect(
        r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
        id,
      ).toEqual([]);
    }
  });
}
