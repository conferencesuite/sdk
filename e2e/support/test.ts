import { test as base, expect } from "@playwright/test";

/**
 * Playwright's `test`, with one addition: in a project whose name ends in `-light`, every page starts in the example
 * site's light theme (daisyUI reads `data-theme` on the root). The flow specs import this `test`, so every axe check
 * inside them runs in both themes (the `chromium` project is dark, the default; `chromium-light` is light) without
 * a copy of any flow. The page-list spec (a11y.spec.ts) loops over both themes itself and stays on plain `test`.
 */
export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    if (testInfo.project.name.endsWith("-light")) {
      await page.addInitScript(() => {
        document.documentElement.setAttribute("data-theme", "example-light");
      });
    }
    await use(page);
  },
});

export { expect };
