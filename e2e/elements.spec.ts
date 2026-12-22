import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { CORS, json, ORG } from "./support/mock";

/**
 * The web components as a plain HTML page would use them: one script tag from the CDN bundle, no framework, a made-up
 * host page on its own origin, and the suite mocked. The bundle is the file jsDelivr serves (`yarn build` makes it).
 */
const BUNDLE = readFileSync(resolve(__dirname, "../packages/elements/dist/cdn/cs-elements.min.js"), "utf8");
const HOST = "http://host.test";

const TIER = { id: "t1", name: "Standard", description: "", hidden: false, remaining: null, offers: [{ id: "o1", label: "", amount: 10000, currency: "usd", startsAt: null, endsAt: null, remaining: null }] };
const catalog = (windowOpen: boolean) => ({
  registration: { windowOpen, startDate: "2099-01-08", endDate: null },
  subscriptionActive: true,
  stripeAccount: "acct_1",
  publishableKey: "pk_test",
  tiers: [TIER],
  addons: [],
});
const SCHEDULE = {
  timezone: "America/Chicago",
  theme: {},
  rooms: [{ id: "r1", name: "Ballroom A", sort: 0 }],
  tracks: [{ id: "k1", name: "Genomics", color: "#1d4ed8", sort: 0 }],
  version: "v1",
  sessions: [
    { id: "s1", title: "Opening keynote", description: "", kind: "keynote", starts_at: "2027-03-17T14:00:00Z", ends_at: "2027-03-17T15:00:00Z", room_id: "r1", track_id: "k1", speakers: [{ name: "Ada Lovelace" }] },
  ],
};

async function host(page: Page, body: string, opts: { open?: boolean; theme?: object } = {}) {
  await page.route(`${HOST}/**`, (r) =>
    r.request().url().endsWith("/cs.js")
      ? r.fulfill({ contentType: "text/javascript", body: BUNDLE })
      : r.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en"><head><title>Host page</title></head><body><main><h1>Our conference</h1>${body}<script type="module" src="/cs.js"></script></main></body></html>` }),
  );
  const preflight = (r: import("@playwright/test").Route) => r.request().method() === "OPTIONS";
  await page.route(/suite\.test\/api\/org\//, (r) => json(r, 200, { ...ORG, theme: opts.theme ?? {} }));
  await page.route(/suite\.test\/api\/registration\/catalog/, (r) => (preflight(r) ? r.fulfill({ status: 204, headers: CORS }) : json(r, 200, catalog(opts.open ?? true))));
  await page.route(/suite\.test\/api\/schedule(\?|$)/, (r) => (preflight(r) ? r.fulfill({ status: 204, headers: CORS }) : json(r, 200, SCHEDULE, { ETag: '"v1"' })));
  await page.route(/suite\.test\/api\/auth\//, (r) => (preflight(r) ? r.fulfill({ status: 204, headers: CORS }) : json(r, 200, { authed: true })));
  await page.route(/supabase\.test/, (r) => json(r, 200, {}));
}

async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }))).toEqual([]);
}

test.describe("web components", () => {
  test("<cs-schedule> lists the programme in the conference's time zone", async ({ page }) => {
    await host(page, `<cs-schedule org="Example" suite-url="https://suite.test"></cs-schedule>`);
    await page.goto(`${HOST}/`);
    await expect(page.getByRole("heading", { name: /March 17/ })).toBeVisible();
    await expect(page.getByText("Opening keynote")).toBeVisible();
    await expect(page.getByText("9:00 AM", { exact: false })).toBeVisible();
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
    await expectNoViolations(page);
  });

  test("<cs-registration> words the state the suite decided, and links only when open", async ({ page }) => {
    await host(page, `<cs-registration org="Example" suite-url="https://suite.test" register-href="/register"></cs-registration>`);
    await page.goto(`${HOST}/`);
    await expect(page.getByRole("link", { name: "Register now" })).toHaveAttribute("href", "/register");
    await expectNoViolations(page);
  });

  test("<cs-registration> before the window opens says when, with no link", async ({ page }) => {
    await host(page, `<cs-registration org="Example" suite-url="https://suite.test" register-href="/register"></cs-registration>`, { open: false });
    await page.goto(`${HOST}/`);
    await expect(page.getByText("Registration opens January 8, 2099.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Register now" })).toHaveCount(0);
  });

  test('theme="org" takes the colours the organizer chose', async ({ page }) => {
    const theme = { bg: "#fafaf9", fg: "#1c1917", surface: "#fdf2f2", accent: "#800000", accent_fg: "#ffffff" };
    await host(page, `<cs-registration org="Example" suite-url="https://suite.test" theme="org" register-href="/r"></cs-registration>`, { theme });
    await page.goto(`${HOST}/`);
    const link = page.getByRole("link", { name: "Register now" });
    await expect(link).toBeVisible();
    await expect(link).toHaveCSS("background-color", "rgb(128, 0, 0)");
  });

  test("<cs-auth> opens a labelled dialog, goes email then password, and Escape closes it", async ({ page }) => {
    await host(page, `<cs-auth org="Example" suite-url="https://suite.test"></cs-auth>`);
    await page.goto(`${HOST}/`);
    await page.getByRole("button", { name: "Sign in" }).click();
    const dialog = page.getByRole("dialog", { name: "Sign in" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Email")).toBeFocused();
    await expectNoViolations(page);
    await dialog.getByLabel("Email").fill("ada@example.com");
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(dialog.getByLabel("Password")).toBeVisible();
    await expect(dialog.getByText("ada@example.com")).toBeVisible();
    await expectNoViolations(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeFocused();
  });
});
