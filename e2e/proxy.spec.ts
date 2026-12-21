import { expect, test } from "@playwright/test";

// @conferencesuite/next on the example site: its proxy keeps the session fresh on every page and protects /account.
// The proxy runs on the server, so the browser's mocks never reach it: it asks the sandbox (the suite's test mode)
// who the org is. This is the only call these specs make to a real suite, and it only reads.
const SUITE = process.env.E2E_SUITE_URL ?? "https://sandbox.conferencesuite.net";
const ORG_NAME = process.env.E2E_ORG ?? "The-Soapbox";

test.describe("the Next.js proxy", () => {
  // If the proxy cannot resolve the org it logs "could not resolve the organization" and skips the session refresh; the
  // redirect tests below still pass on that failure path. So check the answer the proxy depends on: the fields the SDK
  // reads to build its Supabase client and to name the org.
  test("the suite answers the proxy's org lookup with what the SDK reads", async ({ request }) => {
    const response = await request.get(`${SUITE}/api/org/by-name/${ORG_NAME}`);
    expect(response.status()).toBe(200);
    const org = await response.json();
    expect(org.shortName).toBe(ORG_NAME);
    expect(org.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(org.supabase.url).toMatch(/^https:\/\//);
    expect(org.supabase.publishableKey).toBeTruthy();
  });

  test("a page is served while the proxy has resolved the org", async ({ page }) => {
    const response = await page.goto("/schedule");
    expect(response?.status()).toBe(200);
  });

  test("a visitor who asks for a protected page is sent to the home page", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Example conference" })).toBeVisible();
  });

  test("the protection covers everything under the path, and keeps the query off the redirect", async ({ page }) => {
    await page.goto("/account/orders?x=1");
    await expect(page).toHaveURL(/\/$/);
  });

  test("pages outside the protected path are served as before", async ({ page }) => {
    const response = await page.goto("/schedule");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/schedule$/);
  });
});
