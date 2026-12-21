import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Accessibility baseline: every page of the example site has zero WCAG 2.x A/AA violations
 * in dark and light. The flows (sign-in steps, registration steps, schedule views, ...) are
 * checked inside their own specs; a new component joins one of these lists when it ships.
 */
const PAGES = ["/", "/register", "/register/status", "/proposals", "/proposals/call-for-papers", "/schedule", "/history"];

for (const theme of ["dark", "light"] as const) {
  test.describe(`axe (${theme})`, () => {
    for (const path of PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        if (theme === "light") {
          await page.getByLabel("Toggle light and dark theme").click();
          await expect(page.locator("input.theme-controller")).toBeChecked();
        }
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(
          results.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")}: ${n.any[0]?.message ?? n.failureSummary}`),
          })),
        ).toEqual([]);
      });
    }
  });
}

test("the header is usable by keyboard: the sign-in button opens the dialog and Escape returns focus", async ({ page }) => {
  await page.goto("/");
  const signIn = page.getByRole("button", { name: "Sign in" });
  await signIn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(signIn).toBeFocused();
});
