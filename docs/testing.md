# Testing

| Layer | Command | What it covers |
|---|---|---|
| Unit | `yarn test` (vitest) | `core` logic: auth state machine, registration and catalog, forms, schedule, money, names |
| Types, build, size, licences | `yarn typecheck`, `yarn build`, `yarn treeshake`, `yarn licenses` | the shipped shape of each package |
| Browser | `yarn test:e2e` (Chromium), `yarn test:e2e:cross` (all three engines) | axe, keyboard and flow tests on the example site |

## The browser harness

`examples/next` is a plain Next.js site that uses the built packages (`@conferencesuite/core`, `react`, `ui`) the way a
client would: it is both the sample to copy and the app the specs run against. `playwright.config.ts` builds the packages
and the example, starts it in production mode, and runs `e2e/*.spec.ts` in Chromium, Firefox and WebKit.

The suite and Supabase are **mocked per spec** (`page.route`, shared CORS helpers in `e2e/support/mock.ts`), so nothing
here needs the private suite, a database or a Stripe key. CI runs one job per engine (`.github/workflows/ci.yml`) and
uploads the Playwright report when a spec fails.

CI runs the browser jobs inside Playwright's own container image (`mcr.microsoft.com/playwright:v<version>-noble`), so the
browsers and their system libraries are already there: no `playwright install`, no apt. The tag is read from `yarn.lock`
by the `playwright-version` job, so a Playwright bump changes the image with it. Locally, `yarn playwright install` is as
before. If a job ever fails with "Executable doesn't exist", the image tag and the installed Playwright disagree.

Rules for specs:
- Every flow runs axe (WCAG 2.0/2.1 A and AA) on each step, plus a keyboard path. A component is not done until both pass.
- Reduced motion is on in the tests, and the example site honours it, so contrast is never sampled mid-transition.
- A spec asserts what the suite *returns* is shown, never a rule of its own (database-first).
- Names, orgs and URLs in mocks are made up (`example.org`).

## Later: against a real test suite

Contract tests and automated end-to-end runs need a long-lived test deployment of the suite (with the Stripe sandbox and
test data on the database side). Plan: a second Playwright project that points `NEXT_PUBLIC_SUITE_URL` at it and replays the
published `openapi.json`; the mocked specs stay as the fast layer. Tracked in the contract-test issue (#16).
