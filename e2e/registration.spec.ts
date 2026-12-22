import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { CORS, json, ORG } from "./support/mock";

const FORM_ID = "11111111-2222-3333-4444-555555555555";

const offer = (id: string, amount: number, over: object = {}) => ({ id, label: "", amount, currency: "usd", startsAt: null, endsAt: null, remaining: null, ...over });
const TIERS = [
  { id: "t-student", name: "Student", description: "Full-time students", hidden: false, remaining: null, offers: [offer("o-early", 25000, { label: "Early bird" }), offer("o-late", 35000, { label: "Late" })] },
  { id: "t-pro", name: "Professional", description: "", hidden: false, remaining: null, offers: [offer("o-pro", 45000)] },
];
const SPEAKER = { id: "t-speaker", name: "Speaker", description: "Invited speakers", hidden: true, remaining: null, offers: [offer("o-speaker", 10000)] };
const ADDONS = [
  { id: "a-boat", category: "excursion", name: "Harbour boat trip", description: "", maxPerPerson: 2, requiresRegistration: true, eligibleTierIds: null, remaining: 10, offers: [offer("o-boat", 2000)] },
];

const FORM = {
  id: FORM_ID,
  org_id: "o",
  type: "registration",
  meta: { title: "Registration", public: true },
  schema: [
    { id: "q-diet", type: "text", title: "Dietary needs", description: "Anything we should know?", required: false },
    { id: "q-shirt", type: "select", title: "Shirt size", description: "", required: true, items: [{ key: "S" }, { key: "M" }, { key: "L" }] },
    { id: "q-guest", type: "person", title: "Guests", description: "", required: false, repeatable: true, maxItems: 2, itemLabel: "Guest", extras: { email: false } },
    { id: "q-pay", type: "payment", title: "Payment", description: "", required: true },
  ],
};

type Mock = {
  /** Access codes the catalog accepts (case-insensitive); the matching hidden tier appears */
  codes?: string[];
  window?: { startDate: string | null; endDate: string | null; windowOpen: boolean };
  checkout?: { status: number; body: unknown };
  paymentStatus?: "paid" | "unpaid";
  emailStatus?: number;
  /** The payment field's rules (what the form sells) */
  sells?: object;
};

async function mockSuite(page: Page, m: Mock = {}) {
  const calls = { checkout: [] as { headers: Record<string, string>; body: Record<string, unknown> }[], submit: [] as { headers: Record<string, string>; body: Record<string, unknown> }[] };
  await page.route("**/api/org/**", (r) => json(r, 200, ORG));
  await page.route("**/api/registration/catalog**", (r) => {
    const code = new URL(r.request().url()).searchParams.get("code");
    const ok = !!code && (m.codes ?? ["SPEAK"]).some((c) => c.toLowerCase() === code.toLowerCase());
    return json(r, 200, {
      currency: "usd",
      stripeAccount: "acct_test",
      publishableKey: "pk_test_123",
      subscriptionActive: true,
      registration: m.window ?? { startDate: "2026-01-01", endDate: "2099-03-19", windowOpen: true },
      ...(code ? { codeValid: ok } : {}),
      tiers: ok ? [...TIERS, SPEAKER] : TIERS,
      addons: ADDONS,
    });
  });
  await page.route("**/api/form**", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    if (req.method() === "PATCH") {
      calls.submit.push({ headers: req.headers(), body: req.postDataJSON() });
      return json(r, 201, { id: "sub-1" });
    }
    return json(r, 200, m.sells ? { ...FORM, schema: FORM.schema.map((f) => (f.type === "payment" ? { ...f, ...m.sells } : f)) } : FORM);
  });
  await page.route("**/api/stripe/form-checkout", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    calls.checkout.push({ headers: req.headers(), body: req.postDataJSON() });
    const c = m.checkout ?? { status: 200, body: { clientSecret: "cs_test_secret" } };
    return json(r, c.status, c.body);
  });
  await page.route("**/api/stripe/registration-checkout**", (r) =>
    json(r, 200, { status: "complete", payment_status: m.paymentStatus ?? "paid", customer_email: "ada@example.com" }),
  );
  await page.route("**/api/auth/**", (r) =>
    r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: CORS }) : json(r, m.emailStatus ?? 404, m.emailStatus === 200 ? { authed: true } : { message: "x" }),
  );
  // Stripe.js: a stand-in whose embedded checkout just mounts a labelled box
  await page.route("https://js.stripe.com/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `window.Stripe = function () { return { createEmbeddedCheckoutPage: async function (o) { window.__checkoutSecret = o.clientSecret; return { mount: function (el) { el.innerHTML = '<p>Stripe checkout (test double)</p>'; }, destroy: function () {} }; } }; };`,
    }),
  );
  return calls;
}

async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(
    results.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")}: ${n.any[0]?.message ?? n.failureSummary}`) })),
  ).toEqual([]);
}

async function fillDetails(page: Page, over: { email?: string } = {}) {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email").fill(over.email ?? "ada@example.com");
  await page.getByLabel("Institution").fill("Analytical Engines");
  await page.getByLabel("Shirt size").selectOption("M");
}

test.describe("registration window and states", () => {
  test("before it opens, says when (from the suite, not a hardcoded date)", async ({ page }) => {
    await mockSuite(page, { window: { startDate: "2099-01-08", endDate: "2099-03-19", windowOpen: false } });
    await page.goto("/register");
    await expect(page.getByRole("status").filter({ hasText: "Registration opens January 8, 2099" })).toBeVisible();
    await expect(page.getByLabel("First name")).toHaveCount(0);
    await expectNoViolations(page);
  });

  test("after it closes, says so and offers no form", async ({ page }) => {
    await mockSuite(page, { window: { startDate: "2020-01-08", endDate: "2020-03-19", windowOpen: false } });
    await page.goto("/register");
    await expect(page.getByRole("status").filter({ hasText: "Registration is closed" })).toBeVisible();
    await expectNoViolations(page);
  });

  test("the home page button and key date follow the same window", async ({ page }) => {
    await mockSuite(page, { window: { startDate: "2099-01-08", endDate: "2099-03-19", windowOpen: false } });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Registration opens January 8, 2099" })).toBeDisabled();
    await expect(page.getByText("January 8, 2099").first()).toBeVisible();
    await expect(page.getByText("Registration opens Jan 8")).toHaveCount(0);
  });

  test("when open, the home page links to registration", async ({ page }) => {
    await mockSuite(page);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Register now" })).toHaveAttribute("href", "/register");
  });
});

test.describe("an add-ons form", () => {
  test("a guest adds an excursion after registration closed: no tiers, only add-ons", async ({ page }) => {
    const calls = await mockSuite(page, { sells: { sells: "addons", maxPerAddon: 1 }, window: { startDate: "2020-01-08", endDate: "2020-03-19", windowOpen: false } });
    await page.goto("/register");
    await fillDetails(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByRole("heading", { name: "Choose your add-ons" })).toBeFocused();
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
    await expectNoViolations(page);
    // The form's maximum of one wins over the add-on's two
    await expect(page.getByLabel("Quantity for Harbour boat trip")).toHaveAttribute("max", "1");
    await page.getByLabel("Quantity for Harbour boat trip").fill("2");
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByText("Stripe checkout (test double)")).toBeVisible();
    expect(calls.checkout[0].body).toMatchObject({ addons: [{ offer_id: "o-boat", quantity: 1 }], email: "ada@example.com" });
    expect(calls.checkout[0].body).not.toHaveProperty("tier_offer_id");
  });

  test("the return page saves the answers to the form the checkout came from", async ({ page }) => {
    await mockSuite(page, { sells: { sells: "addons" } });
    await page.goto(`/register/status?form_id=${FORM_ID}&session_id=cs_test_123`);
    await expect(page.getByRole("heading", { name: "You're all set" })).toBeVisible();
    await expectNoViolations(page);
  });
});

test.describe("guest registration", () => {
  test("details, then payment, then Stripe (axe on every step)", async ({ page }) => {
    const calls = await mockSuite(page);
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
    await expectNoViolations(page);

    // Nothing filled in: an announced summary, focus on it, and every gap flagged
    await page.getByRole("button", { name: "Continue to payment" }).click();
    const summary = page.getByRole("alert").filter({ hasText: "Please fix" });
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();
    await expect(page.getByLabel("First name")).toHaveAttribute("aria-invalid", "true");
    await expectNoViolations(page);

    await fillDetails(page);
    await page.getByLabel("Dietary needs").fill("Vegetarian");
    await page.getByRole("button", { name: "Add a guest" }).click();
    await page.getByLabel("First name").nth(1).fill("Charles");
    await page.getByLabel("Last name").nth(1).fill("Babbage");
    await page.getByLabel("Affiliation").fill("Difference Engines");
    await page.getByRole("button", { name: "Continue to payment" }).click();

    const payHeading = page.getByRole("heading", { name: "Choose your registration" });
    await expect(payHeading).toBeFocused();
    // Every tier on sale, each offer its own choice; the hidden one is not shown
    await expect(page.getByRole("radio")).toHaveCount(3);
    await expect(page.getByText("Speaker")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
    await expectNoViolations(page);

    // Pick the late price with the keyboard-reachable radio group, and take a boat trip
    await page.getByRole("radio", { name: /Student · Late/ }).check({ force: true });
    await page.getByLabel("Quantity for Harbour boat trip").fill("1");
    await expect(page.getByText("$370.00", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByText("Stripe checkout (test double)")).toBeVisible();
    await expect(page.getByRole("region", { name: "Secure payment form" })).toBeVisible();
    await expectNoViolations(page);

    expect(calls.checkout).toHaveLength(1);
    expect(calls.checkout[0].headers.authorization).toBeUndefined();
    expect(calls.checkout[0].body).toMatchObject({
      org_id: expect.any(String),
      form_id: FORM_ID,
      field_id: "q-pay",
      tier_offer_id: "o-late",
      addons: [{ offer_id: "o-boat", quantity: 1 }],
      email: "ada@example.com",
      fname: "Ada",
      is_public: true,
    });
    // The answers travel with the payment (a bank-transfer payer never returns), and the payment item is not one of them
    const answers = calls.checkout[0].body.answers as { id: string; title: string; value: unknown }[];
    expect(answers.find((a) => a.id === "q-diet")).toMatchObject({ value: "Vegetarian" });
    expect(answers.find((a) => a.id === "q-guest")?.value).toEqual([expect.objectContaining({ fname: "Charles", lname: "Babbage" })]);
    expect(answers.some((a) => a.title === "payment" || a.id === "q-pay")).toBe(false);
    expect(String(calls.checkout[0].body.return_url)).toContain(`/register/status?form_id=${FORM_ID}&session_id={CHECKOUT_SESSION_ID}`);
  });

  test("Enter submits the details step, and Back keeps what was typed", async ({ page }) => {
    await mockSuite(page);
    await page.goto("/register");
    await fillDetails(page);
    await page.getByLabel("Institution").press("Enter");
    await expect(page.getByRole("heading", { name: "Choose your registration" })).toBeFocused();
    await page.getByRole("button", { name: "Back to your details" }).click();
    await expect(page.getByRole("heading", { name: "Your details" })).toBeFocused();
    await expect(page.getByLabel("First name")).toHaveValue("Ada");
  });

  test("an access code reveals a hidden tier; a wrong one says so", async ({ page }) => {
    await mockSuite(page);
    await page.goto("/register");
    await fillDetails(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("button", { name: "Have an access code?" }).click();
    await page.getByLabel("Access code").fill("nope");
    await page.getByLabel("Access code").press("Enter");
    await expect(page.getByText("That code didn't match. Check it and try again.")).toBeVisible();
    await expect(page.getByRole("radio", { name: /Speaker/ })).toHaveCount(0);
    await page.getByLabel("Access code").fill("speak");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("Code accepted.", { exact: false })).toBeVisible();
    await page.getByRole("radio", { name: /Speaker/ }).check({ force: true });
    await expectNoViolations(page);
    // What was typed is still there: the code only changed the catalog
    await page.getByRole("button", { name: "Back to your details" }).click();
    await expect(page.getByLabel("First name")).toHaveValue("Ada");
  });

  test("add-on quantities are priced into the total", async ({ page }) => {
    await mockSuite(page);
    await page.goto("/register");
    await fillDetails(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("radio", { name: /Professional/ }).check({ force: true });
    await page.getByLabel("Quantity for Harbour boat trip").fill("2");
    await expect(page.getByText("$490.00", { exact: true })).toBeVisible();
  });

  test("a guard from the suite is shown in plain words and nothing is mounted", async ({ page }) => {
    await mockSuite(page, { checkout: { status: 409, body: { message: "already", code: "already_registered" } } });
    await page.goto("/register");
    await fillDetails(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("radio", { name: /Professional/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "already registered" })).toBeVisible();
    await expect(page.getByText("Stripe checkout (test double)")).toHaveCount(0);
    await expectNoViolations(page);
  });

  test("registration_closed at checkout (the window shut meanwhile) says it is closed", async ({ page }) => {
    await mockSuite(page, { checkout: { status: 403, body: { message: "closed", code: "registration_closed" } } });
    await page.goto("/register");
    await fillDetails(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("radio", { name: /Professional/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "not open" })).toBeVisible();
  });

  test("an email that already has an account stops a guest until they sign in", async ({ page }) => {
    await mockSuite(page, { emailStatus: 200 });
    await page.goto("/register");
    await fillDetails(page);
    await page.getByLabel("Institution").focus(); // blur runs the lookup
    const hint = page.getByRole("status").filter({ hasText: "already has an account" });
    await expect(hint).toBeVisible();
    await expect(hint).not.toContainText("as a guest");
    await expectNoViolations(page);

    // Enter in the form never blurs the email field: the check runs again on submit
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "already has an account" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Choose your registration" })).toHaveCount(0);

    await hint.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("dialog", { name: "Sign in" })).toBeVisible();
  });

  test("account_exists at checkout (an account made meanwhile) goes back to sign-in, details kept", async ({ page }) => {
    await mockSuite(page, { checkout: { status: 409, body: { message: "x", code: "account_exists" } } });
    await page.goto("/register");
    await fillDetails(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("radio", { name: /Professional/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByRole("dialog", { name: "Sign in" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByLabel("Email *")).toHaveValue("ada@example.com");
    await expect(page.getByRole("status").filter({ hasText: "already has an account" })).toBeVisible();
  });

  test("payment_pending at checkout says the transfer hasn't arrived", async ({ page }) => {
    await mockSuite(page, { checkout: { status: 409, body: { message: "x", code: "payment_pending" } } });
    await page.goto("/register");
    await fillDetails(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("radio", { name: /Professional/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "bank transfer hasn't arrived" })).toBeVisible();
  });
});

test.describe("after Stripe", () => {
  const draft = {
    details: { fname: "Ada", lname: "Lovelace", email: "ada@example.com", institution: "Analytical Engines" },
    values: { "q-diet": "Vegetarian", "q-shirt": "M" },
    selection: { tierOfferId: "o-early", addons: {}, code: "" },
    savedAt: Date.now(),
  };
  const withDraft = (page: Page) =>
    page.addInitScript(([id, d]) => localStorage.setItem(`cs:registration:${id}`, d), [FORM_ID, JSON.stringify(draft)] as const);

  test("a paid session submits the saved answers once, with the payment, then confirms", async ({ page }) => {
    const calls = await mockSuite(page);
    await withDraft(page);
    await page.goto("/register/status?session_id=cs_test_123");
    await expect(page.getByRole("heading", { name: "You're registered" })).toBeFocused();
    expect(calls.submit).toHaveLength(1);
    expect(calls.submit[0].body).toMatchObject({
      id: FORM_ID,
      user_json: { email: "ada@example.com", institution: "Analytical Engines" },
    });
    const data = calls.submit[0].body.data as { id: string; title: string; value: unknown }[];
    expect(data.at(-1)).toEqual({ id: "q-pay", title: "payment", value: "cs_test_123" });
    expect(data.find((d) => d.id === "q-shirt")?.value).toBe("M");
    expect(await page.evaluate((id) => localStorage.getItem(`cs:registration:${id}`), FORM_ID)).toBeNull();
    await expectNoViolations(page);
  });

  test("without saved answers (another device) it still confirms the payment", async ({ page }) => {
    const calls = await mockSuite(page);
    await page.goto("/register/status?session_id=cs_test_123");
    await expect(page.getByRole("heading", { name: "You're registered" })).toBeVisible();
    expect(calls.submit).toHaveLength(0);
  });

  test("an unpaid session explains and links back", async ({ page }) => {
    await mockSuite(page, { paymentStatus: "unpaid" });
    await page.goto("/register/status?session_id=cs_test_123");
    await expect(page.getByRole("heading", { name: "Your payment isn't complete" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to registration" })).toHaveAttribute("href", "/register");
    await expectNoViolations(page);
  });

  test("no session id shows a way back", async ({ page }) => {
    await mockSuite(page);
    await page.goto("/register/status");
    await expect(page.getByRole("heading", { name: "No payment to show" })).toBeVisible();
    await expectNoViolations(page);
  });
});

test.describe("signed-in member", () => {
  const USER = { id: "22222222-2222-2222-2222-222222222222", aud: "authenticated", role: "authenticated", email: "grace@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const SESSION = { access_token: "member-token", token_type: "bearer", expires_in: 3600, refresh_token: "ref", user: USER };

  async function signInAs(page: Page, membership: { paid: boolean; status?: string }) {
    await page.route(/\/auth\/v1\/token/, (r) => json(r, 200, SESSION));
    await page.route(/\/auth\/v1\/user/, (r) => json(r, 200, USER));
    await page.route(/\/auth\/v1\/logout/, (r) => r.fulfill({ status: 204, headers: CORS }));
    await page.route("**/rest/v1/member**", (r) =>
      r.request().method() === "OPTIONS"
        ? r.fulfill({ status: 204, headers: CORS })
        : json(r, 200, { fname: "Grace", lname: "Hopper", institution: "US Navy" }),
    );
    await page.route("**/rest/v1/rpc/my_membership**", (r) =>
      r.request().method() === "OPTIONS"
        ? r.fulfill({ status: 204, headers: CORS })
        : json(r, 200, [
            {
              access: "member",
              paid_this_cycle: membership.paid,
              registration_open: true,
              registration_id: membership.paid || membership.status ? "r1" : null,
              tier_id: membership.paid || membership.status ? "t-pro" : null,
              tier_name: membership.paid || membership.status ? "Professional" : null,
              registration_status: membership.status ?? (membership.paid ? "paid" : null),
              addons: membership.paid ? [{ addonId: "a-boat", name: "Harbour boat trip", quantity: 1 }] : [],
            },
          ]),
    );
    // Sign in through the dialog, as a member would (the suite says the email has an account)
    await page.goto("/");
    await page.getByRole("button", { name: "Sign in" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill("grace@example.com");
    await page.keyboard.press("Enter");
    await dialog.getByLabel("Password", { exact: true }).fill("secret1");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  test("profile is prefilled, and checkout carries the Bearer token", async ({ page }) => {
    const calls = await mockSuite(page, { emailStatus: 200 });
    await signInAs(page, { paid: false });
    await page.goto("/register");
    await expect(page.getByText("Your profile is filled in below.")).toBeVisible();
    await expect(page.getByLabel("First name")).toHaveValue("Grace");
    await expect(page.getByLabel("Institution")).toHaveValue("US Navy");
    await expect(page.getByLabel("Email")).toHaveAttribute("readonly", "");
    await expectNoViolations(page);

    await page.getByLabel("Shirt size").selectOption("L");
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("radio", { name: /Professional/ }).check({ force: true });
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByText("Stripe checkout (test double)")).toBeVisible();
    expect(calls.checkout[0].headers.authorization).toBe("Bearer member-token");
    expect(calls.checkout[0].body).toMatchObject({ email: "grace@example.com", fname: "Grace", tier_offer_id: "o-pro" });
  });

  test("someone already paid this cycle is told so instead of seeing the form", async ({ page }) => {
    await mockSuite(page, { emailStatus: 200 });
    await signInAs(page, { paid: true });
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "You're registered" })).toBeVisible();
    await expect(page.getByText("Your registration: Professional.")).toBeVisible();
    await expect(page.getByText("Harbour boat trip")).toBeVisible();
    await expect(page.getByLabel("First name")).toHaveCount(0);
    await expectNoViolations(page);
  });

  test("a registered member can add an add-on: the order carries no tier", async ({ page }) => {
    const calls = await mockSuite(page, { emailStatus: 200 });
    await signInAs(page, { paid: true });
    await page.goto("/register");
    await page.getByRole("button", { name: "Add to your registration" }).click();
    // One boat trip is already theirs; the limit is two, so one more
    await page.getByLabel("Quantity for Harbour boat trip").fill("1");
    await expectNoViolations(page);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await expect(page.getByText("Stripe checkout (test double)")).toBeVisible();
    expect(calls.checkout[0].body.tier_offer_id).toBeUndefined();
    expect(calls.checkout[0].body.addons).toEqual([{ offer_id: "o-boat", quantity: 1 }]);
  });

  test("a bank transfer that hasn't arrived says the payment is on its way", async ({ page }) => {
    await mockSuite(page, { emailStatus: 200 });
    await signInAs(page, { paid: false, status: "pending" });
    await page.goto("/register");
    await expect(page.getByRole("status").filter({ hasText: "Your payment is on its way" })).toBeVisible();
    await expect(page.getByLabel("First name")).toHaveCount(0);
  });
});
