import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { CORS, json, mockUploads, ORG } from "./support/mock";

const FORM_ID = "22222222-2222-3333-4444-555555555555";

const FIELDS = [
  { id: "q-title", type: "text", title: "Session title", description: "", required: true },
  { id: "q-abs", type: "textarea", title: "Summary", description: "", required: true },
];

type Mock = { banner?: { url: string; alt: string } | null; isPublic?: boolean; schema?: unknown[]; allowMultiple?: boolean; emailStatus?: number; submit?: { status: number; body: unknown } };

async function mockSuite(page: Page, m: Mock = {}) {
  const submits: { headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  await page.route("**/api/org/**", (r) => json(r, 200, ORG));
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
      meta: { title: "Proposals", public: m.isPublic ?? true },
      schema: m.schema ?? FIELDS,
      allow_multiple: m.allowMultiple ?? false,
      banner: m.banner ?? null,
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

// A 1x1 PNG, so the banner loads without leaving the test
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==", "base64");

test.describe("the form banner", () => {
  test("spans the card edge to edge, is rounded on top only and can't be selected or dragged", async ({ page }) => {
    await mockSuite(page, { banner: { url: "https://files.example.test/banner.png", alt: "Annual meeting" } });
    await page.route("https://files.example.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PIXEL }));
    await page.goto("/proposals");
    const banner = page.getByTestId("form-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute("alt", "Annual meeting");
    const card = page.getByRole("form", { name: "Your details" });
    const [b, c] = await Promise.all([banner.boundingBox(), card.boundingBox()]);
    // Inside the 1px card border and nothing else: no side or top margin
    expect(Math.abs(b!.x - c!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(b!.y - c!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(b!.width - c!.width)).toBeLessThanOrEqual(2);
    const style = await banner.evaluate((el) => {
      const s = getComputedStyle(el);
      return { tl: s.borderTopLeftRadius, tr: s.borderTopRightRadius, bl: s.borderBottomLeftRadius, br: s.borderBottomRightRadius, mt: s.marginTop, ml: s.marginLeft, mr: s.marginRight, mb: s.marginBottom, select: s.userSelect, events: s.pointerEvents };
    });
    expect(parseFloat(style.tl)).toBeGreaterThan(0);
    expect(parseFloat(style.tr)).toBeGreaterThan(0);
    expect(parseFloat(style.bl)).toBe(0);
    expect(parseFloat(style.br)).toBe(0);
    expect([style.mt, style.ml, style.mr]).toEqual(["0px", "0px", "0px"]);
    expect(parseFloat(style.mb)).toBeGreaterThan(0);
    expect(style.select).toBe("none");
    expect(style.events).toBe("none");
    await expect(banner).toHaveAttribute("draggable", "false");
  });

  test("a form without one shows none", async ({ page }) => {
    await mockSuite(page);
    await page.goto("/proposals");
    await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
    await expect(page.getByTestId("form-banner")).toHaveCount(0);
  });
});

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

  test("a form with a payment field still opens on the suite instead of failing", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, { id: "q-pay", type: "payment", title: "Fee", description: "", required: false }] });
    await page.goto("/proposals");
    await expect(page.getByText("takes a payment")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open the form" })).toHaveAttribute("href", /\/form\/22222222/);
  });
});

const FILE_FIELD = { id: "q-file", type: "dropzone", title: "Slides", description: "", helperText: "PDF or PowerPoint", required: false };
const PDF = { name: "slides.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") };
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).include("#submit").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

test.describe("file fields", () => {
  test("a guest picks a file: it is checked, submitted, stored and registered, with no axe violations", async ({ page }) => {
    const submits = await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    const up = await mockUploads(page);
    await page.goto("/proposals");
    const input = page.getByLabel("Slides");
    await expect(page.getByText("PDF or PowerPoint")).toBeVisible();
    await axe(page);
    await input.setInputFiles(PDF);
    await expect(page.getByRole("status").filter({ hasText: "Attached: slides.pdf" })).toBeVisible();
    expect(up.checks[0].body).toEqual({ form_id: FORM_ID, files: [{ name: "slides.pdf", size: PDF.buffer.length }] });
    await axe(page);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    // The file field carries its slot; the suite signs a URL for it and the browser PUTs the bytes there
    expect(submits[0].body.data).toContainEqual({ id: "q-file", title: "Slides", value: "0" });
    expect(up.signs[0].body).toEqual({ form_id: FORM_ID, submission_id: "sub-1", files: [{ slot: 0, name: "slides.pdf", size: PDF.buffer.length, content_type: "application/pdf" }] });
    expect(up.puts).toHaveLength(1);
    expect(up.puts[0].method).toBe("PUT");
    expect(up.puts[0].url).toMatch(/^https:\/\/r2\.test\/[0-9a-f-]{36}\/sub-1\/0\?/);
    expect(up.puts[0].headers["content-type"]).toBe("application/pdf");
    // The signature is in the URL: no session reaches the storage
    expect(up.puts[0].headers.authorization).toBeUndefined();
    // Playwright's WebKit does not expose a Blob body sent by XHR to a route (reads as 0 bytes), so the byte count is checked on the other engines
    if (test.info().project.name !== "webkit") expect(up.puts[0].size).toBe(PDF.buffer.length);
    expect(up.registered[0].body).toEqual({ submission_id: "sub-1", updates: [{ index: 0, path: up.puts[0].url.replace("https://r2.test/", "").split("?")[0] }] });
    await expect(page.getByText("some files could not be attached")).toHaveCount(0);
    await axe(page);
  });

  test("submits without a file when none is picked (optional field)", async ({ page }) => {
    const submits = await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    const up = await mockUploads(page);
    await page.goto("/proposals");
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    expect(submits[0].body.data).toContainEqual({ id: "q-file", title: "Slides", value: "" });
    expect(up.signs).toHaveLength(0);
    expect(up.puts).toHaveLength(0);
    expect(up.registered).toHaveLength(0);
  });

  test("a file the suite turns away shows its message, is not attached, and a required field then blocks submit", async ({ page }) => {
    const submits = await mockSuite(page, { schema: [...FIELDS, { ...FILE_FIELD, required: true }] });
    await mockUploads(page, { check: () => ({ ok: false, reason: "too_large", message: "This file is too large. The limit is 5 MB per file." }) });
    await page.goto("/proposals");
    await page.getByLabel(/Slides/).setInputFiles(PDF);
    await expect(page.getByRole("alert").filter({ hasText: "too large. The limit is 5 MB" })).toBeVisible();
    await expect(page.getByLabel(/Slides/)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("button", { name: /Remove/ })).toHaveCount(0);
    await axe(page);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Please fix" })).toBeFocused();
    expect(submits).toHaveLength(0);
    await axe(page);
  });

  test("a file can be removed with the keyboard", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    await mockUploads(page);
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    const remove = page.getByRole("button", { name: "Remove slides.pdf" });
    await remove.focus();
    await page.keyboard.press("Enter");
    await expect(remove).toHaveCount(0);
    await expect(page.getByLabel("Slides")).toBeFocused();
  });

  test("the answers are saved even when storage refuses the file, and the person is told which file", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    const up = await mockUploads(page, { put: () => 403 });
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    await expect(page.getByRole("alert").filter({ hasText: "Slides: " })).toBeVisible();
    expect(up.registered).toHaveLength(0);
    await expect(page.getByRole("button", { name: "Try these files again" })).toBeVisible();
    await axe(page);
  });

  test("a file the suite will not sign is reported in its words, and nothing is sent to storage", async ({ page }) => {
    const submits = await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    const up = await mockUploads(page, { sign: () => ({ ok: false, reason: "storage_full", message: "This form can't take more files." }) });
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    await expect(page.getByRole("alert").filter({ hasText: "Slides: This form can't take more files." })).toBeVisible();
    expect(submits).toHaveLength(1);
    expect(up.puts).toHaveLength(0);
    expect(up.registered).toHaveLength(0);
    await axe(page);
  });

  test("a failed PUT can be retried from the confirmation, and the retry attaches the file", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    // The first PUT fails, the second works
    const up = await mockUploads(page, { put: (n) => (n === 1 ? 500 : 200) });
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Slides: " })).toBeVisible();
    expect(up.registered).toHaveLength(0);
    await axe(page);
    const retry = page.getByRole("button", { name: "Try these files again" });
    await retry.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Your files are attached." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    await expect(page.getByRole("alert").filter({ hasText: "Slides: " })).toHaveCount(0);
    expect(up.signs).toHaveLength(2);
    expect(up.signs[1].body).toMatchObject({ submission_id: "sub-1" });
    expect(up.puts).toHaveLength(2);
    expect(up.registered).toHaveLength(1);
    await axe(page);
  });

  test("upload progress is announced in a polite live region while the file is sent, with no axe violations", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const up = await mockUploads(page, { gate });
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    const status = page.getByRole("status").filter({ hasText: "Uploading files: 0 of 1 done" });
    await expect(status).toBeVisible();
    await expect(status).toHaveAttribute("aria-live", "polite");
    await axe(page);
    release();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    expect(up.registered).toHaveLength(1);
  });

  test("a short name in place of the id: the form is asked for by it, and everything after uses the id it returned", async ({ page }) => {
    const submits = await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    const up = await mockUploads(page);
    const asked: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "GET" && r.url().includes("/api/form?")) asked.push(new URL(r.url()).searchParams.get("id") ?? "");
    });
    await page.goto("/proposals/call-for-papers");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    expect(asked).toEqual(["call-for-papers"]);
    expect(up.checks[0].body).toMatchObject({ form_id: FORM_ID });
    expect(up.signs[0].body).toMatchObject({ form_id: FORM_ID });
    expect(submits[0].body.id).toBe(FORM_ID);
  });

  test("the suite's registration check can still turn a stored file away", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    await mockUploads(page, { register: () => ({ uploads: [null], rejected: [{ name: "File 1", message: "This form can't accept more files right now." }] }) });
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await fill(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Slides: This form can't accept more files right now." })).toBeVisible();
  });

  test("signed out on a members-only form: a clear message instead of a broken control, with no axe violations", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, FILE_FIELD], isPublic: false });
    await page.goto("/proposals");
    await expect(page.getByText("Sign in to attach files.")).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await axe(page);
    await page.getByRole("status").filter({ hasText: "Sign in to attach files" }).getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("dialog", { name: "Sign in" })).toBeVisible();
  });

  test("if the suite refuses the check for a signed-out person, the message is the same", async ({ page }) => {
    await mockSuite(page, { schema: [...FIELDS, FILE_FIELD] });
    await mockUploads(page, { checkStatus: 403 });
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await expect(page.getByRole("alert").filter({ hasText: "Sign in to attach files." })).toBeVisible();
    await axe(page);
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
  test("a signed-in member's file goes through the check and the signing with their token, and to storage with none", async ({ page }) => {
    const submits = await mockSuite(page, { emailStatus: 200, schema: [...FIELDS, FILE_FIELD], isPublic: false });
    const up = await mockUploads(page);
    await signIn(page);
    await page.goto("/proposals");
    await page.getByLabel("Slides").setInputFiles(PDF);
    await expect(page.getByRole("status").filter({ hasText: "Attached: slides.pdf" })).toBeVisible();
    expect(up.checks[0].headers.authorization).toBe("Bearer member-token");
    await page.getByLabel(/Session title/).fill("Weaving numbers");
    await page.getByLabel(/Summary/).fill("How the loom inspired the engine.");
    await axe(page);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByRole("heading", { name: "We received your submission" })).toBeFocused();
    expect(submits[0].headers.authorization).toBe("Bearer member-token");
    expect(up.signs[0].headers.authorization).toBe("Bearer member-token");
    expect(up.puts).toHaveLength(1);
    expect(up.puts[0].headers.authorization).toBeUndefined();
  });
});
