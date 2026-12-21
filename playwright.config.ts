import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
// The suite as the site's server sees it: the Next proxy resolves the org there (GET /api/org/by-name/{name}), and the
// browser's own calls are mocked per spec. It is the sandbox, the suite's test mode (Stripe stubbed, demo data reset
// daily), and its test organization, so the proxy talks to a real suite. Nothing here writes to it.
export const SUITE_URL = process.env.E2E_SUITE_URL ?? "https://sandbox.conferencesuite.net";
export const SUITE_ORG = process.env.E2E_ORG ?? "The-Soapbox";
// The browser tests run the example site (examples/next) in production mode against a
// mocked suite: every request the browser makes to the suite or Supabase is answered by the spec. Only the Next
// proxy's server-side org lookup reaches the sandbox.
//   yarn test:e2e          Chromium, dark and light
//   yarn test:e2e:cross    Chromium (both themes), Firefox and WebKit (what CI runs)
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", reducedMotion: "reduce" },
  projects: [
    // Dark is the example site's default theme. The `-light` project reruns the flow specs (the ones that import
    // ./support/test) in the light theme, so every axe check inside a flow covers both themes.
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "chromium-light",
      use: { ...devices["Desktop Chrome"] },
      testMatch: ["auth", "components", "proposals", "registration", "schedule"].map((n) => `**/${n}.spec.ts`),
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: [
    {
      // NEXT_PUBLIC_* are baked in at build time, so the build gets the same env as the server.
      command: `yarn build && yarn build:example && yarn workspace @conferencesuite/example-next start --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      env: {
        // The example site is configured with a short name only; the suite answers who that is (the browser's view of
        // that answer is the mock in e2e/support/mock.ts)
        NEXT_PUBLIC_ORG: SUITE_ORG,
        NEXT_PUBLIC_SUITE_URL: SUITE_URL,
        NEXT_PUBLIC_REGISTRATION_FORM_ID: "11111111-2222-3333-4444-555555555555",
        NEXT_PUBLIC_PROPOSAL_FORM_ID: "22222222-2222-3333-4444-555555555555",
      },
    },
  ],
});
