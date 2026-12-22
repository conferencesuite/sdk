# Compatibility

**Tested** means a check runs on it in this repository's continuous integration on every change. **Supported** is the range we intend to fix bugs for;
it is a statement of intent, and it is only as good as what is tested. Anything not in either column may work; we do not promise it.

## Browsers

The browser tests run the example site (sign-in, registration, proposals with file upload, schedule) with automated
accessibility checks (axe, WCAG 2.0 and 2.1 A and AA) and keyboard-only paths, on all three engines.

| Browser engine | Used by | Tested | Supported |
|---|---|---|---|
| Chromium | Chrome, Edge, Brave, Opera | Yes | Latest two major versions |
| Firefox (Gecko) | Firefox | Yes | Latest two major versions |
| WebKit | Safari (macOS and iOS) | Yes, as Playwright's WebKit build | Latest two major versions |

Playwright's bundled builds are the latest stable of each engine at the time of the run, so the newest version is the one
tested; the one before it is supported because the SDK uses no feature that is newer than a year or so (it is plain DOM, `fetch`
and Stripe's own scripts). Real Safari on macOS or iOS, and real mobile devices, are not part of the automated tests; the WebKit engine is.

## Runtime and tooling

| | Tested | Supported |
|---|---|---|
| Node.js (build and server) | 22 and 24 (every check, on each) | 22 and newer |
| React | 19 | 19 |
| Next.js (`@conferencesuite/next`) | 16 (all specs, webpack); 15 (the example site builds, in CI) | 15 and 16 (the package's peer range) |
| TypeScript | 7 | Types ship with every package |
| Tailwind CSS / daisyUI (`@conferencesuite/ui`) | 4 / 5 | 4 / 5 |
| Package manager | Yarn 4 | npm and pnpm install the same packages |
| Operating system (CI) | Linux | Anything that runs Node |

`@conferencesuite/core` has no React or Next dependency, needs only `fetch`, and is the right choice for other frameworks.
Vite, Remix, Astro and other frameworks are not tested; they have no special requirements beyond React 19 for the UI package.

## Suite API

Each SDK release is built against one version of the suite's API. [The support policy](support-policy.md) lists which suite
versions each SDK version works with, how long a replaced endpoint keeps working (at least 90 days), and what 0.x minor
releases may change.

## What is not tested

- Real payments: the browser tests mock the suite and Stripe; payment flows are exercised by the suite's own tests against
  Stripe's test mode.
- Internet Explorer, legacy Edge and browsers more than two major versions old.
- Screen readers by hand: automated axe checks and keyboard tests run on every step, but they do not replace a screen reader
  pass.

See [Testing](testing.md) for how the checks run and how to run them yourself.
