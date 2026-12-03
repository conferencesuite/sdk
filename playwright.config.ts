import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
// Specs read the org id too (the agenda is stored per org), so it is set here, before either side starts.
process.env.NEXT_PUBLIC_ORG_ID ||= "00000000-0000-4000-8000-0000000000aa";

// The browser tests run the example site (examples/next) in production mode against a
// mocked suite: every request to the suite or Supabase is answered by the spec.
// Later, contract and end-to-end runs against a long-lived test suite replace the mocks.
//   yarn test:e2e          Chromium
//   yarn test:e2e:cross    Chromium, Firefox and WebKit (what CI runs)
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", reducedMotion: "reduce" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    // NEXT_PUBLIC_* are baked in at build time, so the build gets the same env as the server.
    command: `yarn build && yarn build:example && yarn workspace @conferencesuite/example-next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      NEXT_PUBLIC_ORG_ID: process.env.NEXT_PUBLIC_ORG_ID,
      NEXT_PUBLIC_SUITE_URL: "https://suite.test",
      NEXT_PUBLIC_SUPABASE_URL: "https://supabase.test",
      NEXT_PUBLIC_SUPABASE_PUB_KEY: "test-publishable-key",
      NEXT_PUBLIC_REGISTRATION_FORM_ID: "11111111-2222-3333-4444-555555555555",
      NEXT_PUBLIC_PROPOSAL_FORM_ID: "22222222-2222-3333-4444-555555555555",
    },
  },
});
