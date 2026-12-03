import { expect, test } from "@playwright/test";

// @conferencesuite/next on the example site: its proxy keeps the session fresh on every page and protects /account.
test.describe("the Next.js proxy", () => {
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
