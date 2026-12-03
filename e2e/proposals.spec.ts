import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { CORS, json } from "./support/mock";

const FORM_ID = "22222222-2222-3333-4444-555555555555";

const FIELDS = [
  { id: "q-title", type: "text", title: "Session title", description: "", required: true },
  { id: "q-abs", type: "textarea", title: "Summary", description: "", required: true },
];

type Mock = { schema?: unknown[]; allowMultiple?: boolean; emailStatus?: number; submit?: { status: number; body: unknown } };

async function mockSuite(page: Page, m: Mock = {}) {
  const submits: { headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  await page.route("**/api/org/**", (r) => json(r, 200, { id: "o", url: "https://example.org", name: "Example", shortName: "Example" }));
  await page.route("**/api/form**", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    if (req.method() === "PATCH") {
      submits.push({ headers: req.headers(), body: req.postDataJSON() });
      const s = m.submit ?? { status: 201, body: { id: "sub-1" } };
      return json(r, s.status, s.body);
    }
    return json(r, 200, {
      id: FORM_ID,
      org_id: "o",
      type: "session",
      meta: { title: "Proposals", public: true },
      schema: m.schema ?? FIELDS,
      allow_multiple: m.allowMultiple ?? false,
    });
  });
  await page.route("**/api/auth/**", (r) =>
    r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: CORS }) : json(r, m.emailStatus ?? 404, m.emailStatus === 200 ? { authed: true } : { message: "x" }),
  );
  return submits;
}

async function fill(page: Page) {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByLabel("Institution").fill("Analytical Engines");
  await page.getByLabel(/Session title/).fill("Weaving numbers");
  await page.getByLabel(/Summary/).fill("How the loom inspired the engine.");
}

test.describe("the proposal form", () => {
  test("a guest submits it natively, and it has no axe violations", async ({ page }) => {
    const submits = await mockSuite(page);
    await page.goto("/proposals");
    await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
    const results = await new AxeBuilder({ page }).include("#submit").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    expect(submits).toHaveLength(1);
    expect(submits[0].headers.authorization).toBeUndefined();
    expect(submits[0].body).toMatchObject({
      id: FORM_ID,
      user_json: { email: "ada@example.com", institution: "Analytical Engines" },
    });
    // One entry per person unless the form allows more
    await expect(page.getByRole("button", { name: "Submit another" })).toHaveCount(0);
  });

  test("checks the required answers before sending", async ({ page }) => {
    const submits = await mockSuite(page);
    await page.goto("/proposals");
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Please fix" })).toBeFocused();
    expect(submits).toHaveLength(0);
  });

  test("an email with an account is asked to sign in first, and nothing is sent", async ({ page }) => {
    const submits = await mockSuite(page, { emailStatus: 200 });
    await page.goto("/proposals");
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "already has an account" })).toBeVisible();
    expect(submits).toHaveLength(0);
    await page.getByRole("status").filter({ hasText: "already has an account" }).getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("dialog", { name: "Sign in" })).toBeVisible();
  });

  test("account_exists from the suite (an account made meanwhile) opens sign-in", async ({ page }) => {
    await mockSuite(page, { submit: { status: 409, body: { message: "x", code: "account_exists" } } });
    await page.goto("/proposals");
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Sign in" })).toBeVisible();
  });

  test("a form that allows several entries offers another", async ({ page }) => {
    await mockSuite(page, { allowMultiple: true });
    await page.goto("/proposals");
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await page.getByRole("button", { name: "Submit another" }).click();
    await expect(page.getByLabel(/Session title/)).toHaveValue("");
  });

  test("a form with a file field opens on the suite instead of failing", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, { id: "q-file", type: "dropzone", title: "Slides", description: "", required: false }] });
    await page.goto("/proposals");
    await expect(page.getByText("takes file uploads")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open the form" })).toHaveAttribute("href", /\/form\/22222222/);
  });
});

test.describe("signed in", () => {
  const USER = { id: "22222222-2222-2222-2222-222222222222", aud: "authenticated", role: "authenticated", email: "grace@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const SESSION = { access_token: "member-token", token_type: "bearer", expires_in: 3600, refresh_token: "ref", user: USER };

  async function signIn(page: Page) {
    await page.route(/\/auth\/v1\/token/, (r) => json(r, 200, SESSION));
    await page.route(/\/auth\/v1\/user/, (r) => json(r, 200, USER));
    await page.route(/\/auth\/v1\/logout/, (r) => r.fulfill({ status: 204, headers: CORS }));
    await page.route("**/rest/v1/member**", (r) =>
      r.request().method() === "OPTIONS"
        ? r.fulfill({ status: 204, headers: CORS })
        : json(r, 200, { fname: "Grace", lname: "Hopper", institution: "US Navy" }),
    );
    await page.goto("/");
    await page.getByRole("button", { name: "Sign in" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill("grace@example.com");
    await page.keyboard.press("Enter");
    await dialog.getByLabel("Password", { exact: true }).fill("secret1");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  test("shows who they submit as in a compact read-only card, with no editable details", async ({ page }) => {
    await mockSuite(page, { emailStatus: 200 });
    await signIn(page);
    await page.goto("/proposals");
    const card = page.getByTestId("signed-in-card");
    await expect(card).toContainText("Grace Hopper");
    await expect(card).toContainText("US Navy");
    await expect(card).toContainText("grace@example.com");
    // Nothing to edit: the suite takes the identity from the session
    await expect(page.getByLabel("First name")).toHaveCount(0);
    await expect(page.getByLabel("Institution")).toHaveCount(0);
    await expect(page.getByLabel("Role")).toHaveCount(0);
    const results = await new AxeBuilder({ page }).include("#submit").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  test("submits with the Bearer token and no guest details", async ({ page }) => {
    const submits = await mockSuite(page, { emailStatus: 200 });
    await signIn(page);
    await page.goto("/proposals");
    await page.getByLabel(/Session title/).fill("Weaving numbers");
    await page.getByLabel(/Summary/).fill("How the loom inspired the engine.");
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    expect(submits).toHaveLength(1);
    expect(submits[0].headers.authorization).toBe("Bearer member-token");
    expect(submits[0].body.user_json).toBeUndefined();
  });
});
