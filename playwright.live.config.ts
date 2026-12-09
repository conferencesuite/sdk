import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3200);
// Real flows: the example site against a running suite and a long-lived test organization (not the mocked suite
// of playwright.config.ts). Nightly and on demand, never on a pull request, so an outage of the test
// organization cannot fail someone's change.
//
//   LIVE_ORG=The-Soapbox SUITE_URL=https://www.conferencesuite.net yarn test:live
//
// With DEMO_RESET_URL and DEMO_RESET_SECRET set, the demo organizations are reset first (the nightly cron does it
// too); that also (re)applies the fixtures the specs rely on: the abstracts form and the schedule.
export default defineConfig({
  testDir: "./e2e-live",
  globalSetup: "./e2e-live/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", reducedMotion: "reduce" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `yarn build && yarn build:example && yarn workspace @conferencesuite/example-next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: {
      NEXT_PUBLIC_ORG: process.env.LIVE_ORG ?? "The-Soapbox",
      NEXT_PUBLIC_SUITE_URL: process.env.SUITE_URL ?? "https://www.conferencesuite.net",
      // The fixture form's short name (seed_demo_org); a short name works wherever a form id does
      NEXT_PUBLIC_PROPOSAL_FORM_ID: process.env.LIVE_FORM ?? "demo-abstracts",
    },
  },
});
