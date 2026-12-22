/**
 * The Conference Suite, stubbed in the page: Storybook has no suite behind it, so `fetch` answers the few endpoints the
 * elements call with sample data. Nothing leaves the page. An org's name here is its theme's name.
 */
export const SUITE = "https://storybook.test";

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

/** Which registration state the stub reports ("closed" shows the other wording): a story sets it before it renders. */
export const state = { registrationOpen: true };

export function installSuiteStub() {
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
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
    if (path === "/api/registration/catalog") return json(catalog(state.registrationOpen));
    if (path === "/api/schedule") return json(SCHEDULE, 200, { ETag: '"v1"' });
    if (path.startsWith("/api/auth/")) return json({ message: "not found" }, 404);
    return json({ message: "This is a sample: nothing is saved." }, 400);
  };
}
