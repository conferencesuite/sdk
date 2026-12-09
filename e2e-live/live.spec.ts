import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Real flows against the test organization: the published schedule renders, a guest can send an abstract with a
 * file, and the sign-in dialog opens. The fixtures (the abstracts form, the schedule) come from the suite's
 * `seed_demo_org`; the specs assert what the suite returns, never a rule of their own.
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

test("the published schedule renders the fixture sessions, with no axe violations", async ({ page }) => {
  await page.goto("/schedule");
  await expect(page.getByRole("heading", { level: 1, name: "Schedule" })).toBeVisible();
  await expect(page.getByText("Opening session").first()).toBeVisible({ timeout: 30_000 });
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test("a guest sends an abstract with a file, and the suite confirms it", async ({ page }) => {
  const stamp = Date.now();
  await page.goto("/proposals");
  await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("First name").fill("Live");
  await page.getByLabel("Last name").fill("Flow");
  await page.getByLabel("Email").fill(`live-flow-${stamp}@example.test`);
  await page.getByLabel("Institution").fill("The SDK's nightly run");
  await page.getByLabel(/^Title/).fill(`Live flow ${stamp}`);
  await page.getByLabel(/^Abstract/).fill("Sent by the live-flow workflow; the nightly reset removes it.");
  await page.getByLabel(/Slides/).setInputFiles({ name: "slides.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% live flow\n") });
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "We received your submission" })).toBeVisible({ timeout: 60_000 });
});

test("an address with no account is not asked to sign in", async ({ page }) => {
  await page.goto("/proposals");
  await page.getByLabel("Email").fill(`nobody-${Date.now()}@example.test`);
  await page.getByLabel("First name").click();
  await expect(page.getByRole("alert").filter({ hasText: "already has an account" })).toHaveCount(0);
});
