import { test as base, expect } from "@playwright/test";

const SUITE_URL = process.env.SUITE_URL || "https://www.conferencesuite.net";
const ORG = process.env.LIVE_ORG || "The-Soapbox";

/**
 * The suite answers a browser only from an org's registered address, and this example runs on localhost. So the
 * suite's calls are sent on as if from that address, and the answer is handed to the local page. Everything else is
 * real: the suite, its rules, the data. (The suite's own tests cover who CORS lets in.)
 */
export const test = base.extend<object, { orgOrigin: string }>({
  orgOrigin: [
    async ({ playwright }, use) => {
      const request = await playwright.request.newContext();
      const res = await request.get(`${SUITE_URL}/api/org/by-name/${encodeURIComponent(ORG)}`);
      expect(res.ok(), `the suite knows the organization ${ORG}`).toBe(true);
      const { url } = (await res.json()) as { url: string };
      await request.dispose();
      await use(new URL(url).origin);
    },
    { scope: "worker" },
  ],
  page: async ({ page, baseURL, orgOrigin }, use) => {
    await page.route(`${new URL(SUITE_URL).origin}/api/**`, async (route) => {
      const response = await route.fetch({ headers: { ...route.request().headers(), origin: orgOrigin } });
      await route.fulfill({
        response,
        headers: { ...response.headers(), "access-control-allow-origin": new URL(baseURL!).origin },
      });
    });
    await use(page);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  },
});

export { expect };
