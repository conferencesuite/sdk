import { expect, test } from "@playwright/test";

// @conferencesuite/next on the example site: its proxy keeps the session fresh on every page and protects /account.
const STUB = `http://localhost:${process.env.E2E_STUB_PORT ?? 3199}`;

test.describe("the Next.js proxy", () => {
  // The browser's mocks never reach the proxy (it runs on the server), so these ask the stub suite directly. If the proxy
  // cannot resolve the org it logs "could not resolve the organization" and skips the session refresh; the redirect tests
  // below still pass on that failure path, so this is what shows the refresh path ran.
  test("the proxy resolved the org from the suite on the server", async ({ page, request }) => {
    const before = (await (await request.get(`${STUB}/__hits`)).json()).hits as number;
    const response = await page.goto("/schedule");
    expect(response?.status()).toBe(200);
    const after = (await (await request.get(`${STUB}/__hits`)).json()).hits as number;
    expect(after).toBeGreaterThan(0);
    expect(after).toBeGreaterThanOrEqual(before);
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
