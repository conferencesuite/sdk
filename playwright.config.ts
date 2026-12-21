import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
// The suite as the site's server sees it (the proxy resolves the org there); the browser's view is mocked per spec
const STUB_PORT = Number(process.env.E2E_STUB_PORT ?? 3199);
// The browser tests run the example site (examples/next) in production mode against a
// mocked suite: every request to the suite or Supabase is answered by the spec.
// Later, contract and end-to-end runs against a long-lived test suite replace the mocks.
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
      command: "node e2e/support/stub-suite.ts",
      url: `http://localhost:${STUB_PORT}/__hits`,
      reuseExistingServer: !process.env.CI,
      env: { E2E_STUB_PORT: String(STUB_PORT) },
    },
    {
      // NEXT_PUBLIC_* are baked in at build time, so the build gets the same env as the server.
      command: `yarn build && yarn build:example && yarn workspace @conferencesuite/example-next start --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      env: {
        // The example site is configured with a short name only; the mocked suite answers who that is (e2e/support/mock.ts)
        NEXT_PUBLIC_ORG: "example",
        NEXT_PUBLIC_SUITE_URL: `http://localhost:${STUB_PORT}`,
        NEXT_PUBLIC_REGISTRATION_FORM_ID: "11111111-2222-3333-4444-555555555555",
        NEXT_PUBLIC_PROPOSAL_FORM_ID: "22222222-2222-3333-4444-555555555555",
      },
    },
  ],
});
