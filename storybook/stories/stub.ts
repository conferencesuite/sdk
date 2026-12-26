/**
 * The Conference Suite, stubbed in the page: Storybook has no suite behind it, so `fetch` answers the few endpoints the
 * elements call with sample data. Nothing leaves the page. An org's name here is its theme's name.
 */
export const SUITE = "https://storybook.test";
const SUPABASE = "https://supabase.storybook.test";
/** The forms the stub serves (ids are made up). */
export const REGISTRATION_FORM = "reg";
export const PROPOSAL_FORM = "proposal";

export const THEMES: Record<string, Record<string, string>> = {
  Default: {},
  Forest: { preset: "Forest", bg: "#fafaf9", fg: "#1c1917", surface: "#f0fdf4", accent: "#047857", accent_fg: "#ffffff" },
  Ocean: { preset: "Ocean", bg: "#f8fafc", fg: "#0f172a", surface: "#eff6ff", accent: "#1d4ed8", accent_fg: "#ffffff" },
  Maroon: { preset: "Maroon", bg: "#fffbf5", fg: "#1c1917", surface: "#fdf2f2", accent: "#800000", accent_fg: "#ffffff" },
};

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

const SCHEDULE = {
  timezone: "America/Chicago",
  theme: {},
  version: "v1",
  rooms: [{ id: "r1", name: "Ballroom A", sort: 0 }, { id: "r2", name: "Room B", sort: 1 }],
  tracks: [{ id: "k1", name: "Genomics", color: "#1d4ed8", sort: 0 }, { id: "k2", name: "AI", color: "#b91c1c", sort: 1 }],
  sessions: [
    { id: "s1", title: "Opening keynote", description: "", kind: "keynote", starts_at: "2027-03-17T14:00:00Z", ends_at: "2027-03-17T15:00:00Z", room_id: "r1", track_id: null, speakers: [{ name: "Ada Lovelace" }] },
    { id: "s2", title: "Single-cell genomics", description: "", kind: "talk", starts_at: "2027-03-17T15:15:00Z", ends_at: "2027-03-17T16:15:00Z", room_id: "r2", track_id: "k1", speakers: [{ name: "Barbara McClintock" }] },
    { id: "s3", title: "Machine learning in toxicology", description: "", kind: "talk", starts_at: "2027-03-18T15:00:00Z", ends_at: "2027-03-18T16:00:00Z", room_id: "r1", track_id: "k2", speakers: [] },
  ],
};

const catalog = (open: boolean) => ({
  registration: { windowOpen: open, startDate: "2099-01-08", endDate: null },
  subscriptionActive: true,
  stripeAccount: "acct_demo",
  publishableKey: "pk_test_demo",
  tiers: [{ id: "t1", name: "Standard", description: "", hidden: false, remaining: null, offers: [{ id: "o1", label: "", amount: 10000, currency: "usd", startsAt: null, endsAt: null, remaining: null }] }],
  addons: [],
});

const FORMS: Record<string, unknown> = {
  [REGISTRATION_FORM]: {
    id: "11111111-2222-4333-8444-555555555555",
    org_id: "00000000-0000-4000-8000-000000000001",
    type: "registration",
    meta: { title: "Registration", public: true },
    schema: [
      { id: "diet", type: "select", title: "Dietary needs", description: "", required: false, items: [{ key: "none", label: "None" }, { key: "veg", label: "Vegetarian" }, { key: "vegan", label: "Vegan" }] },
      { id: "pay", type: "payment", title: "Payment", description: "", required: true },
    ],
    banner: null,
  },
  [PROPOSAL_FORM]: {
    id: "22222222-2222-4333-8444-555555555555",
    org_id: "00000000-0000-4000-8000-000000000001",
    type: "abstract",
    meta: { title: "Submit an abstract", description: "Tell us about your talk.", public: true },
    schema: [
      { id: "title", type: "text", title: "Title", description: "", required: true, maxLength: 120 },
      { id: "abstract", type: "textarea", title: "Abstract", description: "Up to 250 words.", required: true, maxWords: 250 },
      { id: "kind", type: "select", title: "Format", description: "", required: true, items: [{ key: "talk", label: "Talk" }, { key: "poster", label: "Poster" }] },
      { id: "authors", type: "person", title: "Authors", description: "", required: true, repeatable: true, maxItems: 4, itemLabel: "Author", extras: { email: true } },
    ],
    banner: { url: "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='400'%3E%3Crect width='1600' height='400' fill='%231d4ed8'/%3E%3Ctext x='60' y='230' font-size='110' fill='white' font-family='sans-serif'%3EExample conference%3C/text%3E%3C/svg%3E", alt: "" },
  },
};

const HISTORY = [
  { version: 2, current: true, saved_at: "2027-01-12T15:30:00Z", files: [], data: [{ id: "title", title: "Title", value: "Single-cell methods, revisited" }, { id: "kind", title: "Format", value: "talk" }] },
  { version: 1, current: false, saved_at: "2027-01-05T10:00:00Z", files: [], data: [{ id: "title", title: "Title", value: "Single-cell methods" }, { id: "kind", title: "Format", value: "poster" }] },
];

/**
 * A signed-in session, as a cookie the SDK's Supabase client reads when it starts (nothing is verified: the stub answers
 * the few calls that follow). A guest has no cookie. Set it before the provider mounts.
 */
export function setSignedIn(on: boolean) {
  const name = "sb-supabase-auth-token";
  if (!on) {
    document.cookie = `${name}=; path=/; max-age=0`;
    return;
  }
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = { id: "00000000-0000-4000-8000-0000000000ee", aud: "authenticated", role: "authenticated", email: "ada@example.com", app_metadata: {}, user_metadata: {}, created_at: "2027-01-01T00:00:00Z" };
  const session = { access_token: `${b64({ alg: "none" })}.${b64({ sub: user.id, exp, aud: "authenticated" })}.stub`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "stub", user };
  document.cookie = `${name}=base64-${b64(session)}; path=/; max-age=3600`;
}

/** Which registration state the stub reports ("closed" shows the other wording): a story sets it before it renders. */
export const state = { registrationOpen: true };

export function installSuiteStub() {
  // Stripe.js, stubbed: the real one needs a live key and shows its own frame
  (window as unknown as { Stripe: unknown }).Stripe = () => ({
    initEmbeddedCheckout: async () => ({
      mount(node: HTMLElement) {
        node.innerHTML = '<div style="border:1px dashed currentColor;border-radius:8px;padding:2rem;text-align:center">Stripe\'s embedded checkout appears here (a sample: no card is taken).</div>';
      },
      destroy() {},
    }),
  });
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    // Supabase: no profile, no membership, nothing stored
    if (url.startsWith(SUPABASE)) {
      const p = new URL(url).pathname;
      if (p.startsWith("/auth/v1/user")) return json({ id: "00000000-0000-4000-8000-0000000000ee", aud: "authenticated", email: "ada@example.com", app_metadata: {}, user_metadata: {}, created_at: "2027-01-01T00:00:00Z" });
      if (p.startsWith("/rest/v1/")) return json([]);
      return json({ message: "This is a sample: nothing is saved." }, 400);
    }
    if (!url.startsWith(SUITE)) return real(input, init);
    const path = new URL(url).pathname;
    const org = decodeURIComponent(path.split("/").pop() ?? "");
    if (path.startsWith("/api/org/by-name/")) {
      return json({
        id: "00000000-0000-4000-8000-000000000001", url: "https://example.org", name: org, shortName: org, shortNameLabel: org,
        alias: false, timezone: "America/Chicago", theme: THEMES[org] ?? {}, currency: "usd",
        supabase: { url: "https://supabase.storybook.test", publishableKey: "demo" },
      });
    }
    if (path === "/api/registration/catalog") {
      const code = new URL(url).searchParams.get("code");
      const base = catalog(state.registrationOpen);
      // The code "EARLY" unlocks a hidden tier, so the access-code flow can be tried
      if (code?.toUpperCase() === "EARLY") return json({ ...base, codeValid: true, tiers: [...base.tiers, { id: "t2", name: "Early supporter", description: "Unlocked by your code", hidden: true, remaining: 5, offers: [{ id: "o2", label: "", amount: 6000, currency: "usd", startsAt: null, endsAt: null, remaining: 5 }] }] });
      return json(code ? { ...base, codeValid: false } : base);
    }
    if (path === "/api/schedule") return json(SCHEDULE, 200, { ETag: '"v1"' });
    if (path === "/api/schedule/me") return json({ session_ids: [], feed_url: `${SUITE}/api/schedule/ical?token=sample` });
    if (path === "/api/form") {
      const id = new URL(url).searchParams.get("id") ?? "";
      const form = FORMS[id] ?? Object.values(FORMS).find((f) => (f as { id: string }).id === id);
      return form ? json(form) : json({ message: "No such form" }, 404);
    }
    if (path === "/api/form/history") return json({ versions: HISTORY });
    if (path === "/api/stripe/form-checkout") return json({ clientSecret: "cs_sample_secret" });
    if (path === "/api/stripe/registration-checkout") return json({ status: "complete", payment_status: "paid", customer_email: "ada@example.com" });
    // An address that "has an account" signs in; any other signs up
    if (path.startsWith("/api/auth/")) return new URL(url).searchParams.get("email") === "ada@example.com" ? json({ authed: true }) : json({ message: "not found" }, 404);
    return json({ message: "This is a sample: nothing is saved." }, 400);
  };
}
