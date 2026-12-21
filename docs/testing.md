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

The browser's calls to the suite and Supabase are **mocked per spec** (`page.route`, shared CORS helpers in
`e2e/support/mock.ts`), so no spec writes anything, and nothing needs a database or a Stripe key. The one call a mock can't
catch is the Next proxy's own, which runs on the server: it asks the suite who the org is (`GET /api/org/by-name/{name}`).
That goes to the **sandbox** (`https://sandbox.conferencesuite.net`, the suite's test mode: Stripe stubbed), which runs on the
**live database**. That database supports test organizations, so the specs only ever name a test org (**The-Soapbox**) and only
read from it; never point `E2E_ORG` at a real organization. Override with `E2E_SUITE_URL` and `E2E_ORG`. If the sandbox is down, the proxy's lookup spec fails and the rest
still pass. CI runs one job per engine (`.github/workflows/ci.yml`) and uploads the Playwright report when a spec fails.

CI runs the browser jobs inside Playwright's own container image (`mcr.microsoft.com/playwright:v<version>-noble`), so the
browsers and their system libraries are already there: no `playwright install`, no apt. The tag is read from `yarn.lock`
by the `playwright-version` job, so a Playwright bump changes the image with it. Locally, `yarn playwright install` is as
before. If a job ever fails with "Executable doesn't exist", the image tag and the installed Playwright disagree.

Rules for specs:
- Every flow runs axe (WCAG 2.0/2.1 A and AA) on each step, plus a keyboard path. A component is not done until both pass.
- Every component has a spec: `e2e/components.spec.ts` covers `EntryHistory` and `ScheduleBadge` (every state they can show) and the call-for-papers page; the flow specs cover the rest.
- The flow specs run twice on Chromium: dark (the example's default) and `chromium-light` (`e2e/support/test.ts` sets `data-theme="example-light"` before the page loads), so a contrast bug in either palette is caught.
- Reduced motion is on in the tests, and the example site honours it, so contrast is never sampled mid-transition.
- A spec asserts what the suite *returns* is shown, never a rule of its own (database-first).
- Names, orgs and URLs in mocks are made up (`example.org`).

## Against a real suite

Two layers talk to a running suite and a long-lived test organization (the Soapbox, and the Japan test org). Neither runs on a pull request: a pull request must not fail because the test organization is down.

| Layer | Command | What it checks |
|---|---|---|
| Contract | `yarn test:contract` | Calls the public, unauthenticated operations of a suite and checks each answer's status is documented and its body matches `openapi/openapi.json`. Read-only. Defaults to production and the Soapbox; `SUITE_URL` and `CONTRACT_ORG_ID` change that. |
| Live flows | `yarn test:live` | The example site against a real suite (`playwright.live.config.ts`, `e2e-live/`): the published schedule, a guest sending an abstract with a file, the sign-in check. Chromium only. The suite answers browsers only from the organization's base URL and the example runs on localhost, so `e2e-live/fixtures.ts` sends the suite calls with that origin; CORS itself is tested in the suite. |

The contract test also fails when the spec gains an operation it neither covers nor lists as deliberately left out, so a new endpoint is a decision, not an accident. Signed-in operations are not called (they need a session); their shapes are covered by the mocked specs and by the suite's own tests.

**In CI:**
- `ci.yml` runs the contract test on every push to `main`, so a failing contract blocks the release (the release workflow starts only after CI succeeds). It does not run on pull requests.
- `contract.yml` runs nightly and on demand: the contract test alone (read-only, no browsers), so it has its own badge and a drifted spec does not hide the live flows.
- `live-flow.yml` runs nightly and on demand: the live flows. Optional secrets `DEMO_RESET_URL` (the suite's `demo-reset` function) and `DEMO_RESET_SECRET` reset the demo organizations first, which also re-applies the fixtures the flows rely on (the `demo-abstracts` form and a small schedule). Repository variables `SUITE_URL` and `LIVE_ORG` point it at the test site or another organization.
- Runs share one organization, so they are serialized (`concurrency`).

When a contract test fails, one of two things drifted: fix the suite's contract (`src/lib/contract`, then `yarn openapi` there and `node scripts/sync-openapi.mjs ../suite` here) or fix the endpoint.
