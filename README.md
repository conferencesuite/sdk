# Conference Suite SDK

[![CI](https://github.com/conferencesuite/sdk/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/conferencesuite/sdk/actions/workflows/ci.yml)
[![Contract](https://github.com/conferencesuite/sdk/actions/workflows/contract.yml/badge.svg?branch=main)](https://github.com/conferencesuite/sdk/actions/workflows/contract.yml)
[![Live flow](https://github.com/conferencesuite/sdk/actions/workflows/live-flow.yml/badge.svg?branch=main)](https://github.com/conferencesuite/sdk/actions/workflows/live-flow.yml)
[![Secret scan](https://github.com/conferencesuite/sdk/actions/workflows/secret-scan.yml/badge.svg?branch=main)](https://github.com/conferencesuite/sdk/actions/workflows/secret-scan.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/types-included-3178c6.svg)](docs/public-api.md)
[![Accessibility: axe on every flow](https://img.shields.io/badge/a11y-axe%20%2B%20keyboard%20tests-2ea44f.svg)](docs/testing.md)
[![Browsers: Chromium, Firefox, WebKit](https://img.shields.io/badge/browsers-Chromium%20%C2%B7%20Firefox%20%C2%B7%20WebKit-orange.svg)](docs/compatibility.md)
[![API reference](https://img.shields.io/badge/API-OpenAPI%203.1-6ba539.svg)](https://conferencesuite.github.io/sdk/)

[![@conferencesuite/core](https://img.shields.io/npm/v/@conferencesuite/core?label=core)](https://www.npmjs.com/package/@conferencesuite/core)
[![@conferencesuite/react](https://img.shields.io/npm/v/@conferencesuite/react?label=react)](https://www.npmjs.com/package/@conferencesuite/react)
[![@conferencesuite/ui](https://img.shields.io/npm/v/@conferencesuite/ui?label=ui)](https://www.npmjs.com/package/@conferencesuite/ui)
[![@conferencesuite/next](https://img.shields.io/npm/v/@conferencesuite/next?label=next)](https://www.npmjs.com/package/@conferencesuite/next)
[![@conferencesuite/elements](https://img.shields.io/npm/v/@conferencesuite/elements?label=elements)](https://www.npmjs.com/package/@conferencesuite/elements)

Client libraries and UI for sites that run on the [Conference Suite](https://www.conferencesuite.net):
sign-in, registration, forms, schedule and recordings, in your organization's own colours and with its banner.

> **Status: preparing 1.0.** The packages are published and in production on real conference sites. Until 1.0, a
> minor version may contain breaking changes, listed in the changelog. See the [support policy](docs/support-policy.md).

## Start here

1. [Getting started](docs/getting-started.md): install, configure, first page.
2. [Usage examples](docs/usage.md): sign-in, proposals, your colours and banner, schedule, entry history, web components, core without React.
3. [Environment setup](docs/environment.md): variables, CORS, shared sign-in, dynamic and static sites.
4. [Compatibility](docs/compatibility.md): the browsers, runtimes and tools that are tested and supported.
5. [API reference](https://conferencesuite.github.io/sdk/) and the [public API](docs/public-api.md).

A working site to copy is in [`examples/next`](examples/next); it is also what the browser tests run against.

## How it fits

The Conference Suite keeps every rule (limits, pricing, paid state, guards) in its database. The SDK is
a thin client: it calls the suite's API with the public key and the signed-in person's token, and renders
what the database decided. It holds no secrets and no business rules.

| Package | What it is |
|---|---|
| `@conferencesuite/core` | Plain TypeScript: API client, auth state machine, registration and schedule logic, schemas |
| `@conferencesuite/react` | Hooks over `core` |
| `@conferencesuite/ui` | Accessible components (Tailwind + daisyUI classes, Ark UI), painted with the org's colours (`OrgTheme`) and showing its form banner |
| `@conferencesuite/next` | Session and proxy helpers for Next.js |
| `@conferencesuite/elements` | Web components (`<cs-auth>`, `<cs-schedule>`, `<cs-registration>`) for sites without React |
| `openapi/` | The published API contract |

Every release is published from GitHub Actions with npm provenance, after the types, unit tests, build, licence audit and the
browser tests on three engines have passed ([how releases work](docs/releasing.md)).

## License

[Apache-2.0](LICENSE). The names and logos are not licensed: see [TRADEMARKS.md](TRADEMARKS.md).
Contributions need a signed [CLA](CLA.md): see [CONTRIBUTING.md](CONTRIBUTING.md).
Security reports: [SECURITY.md](SECURITY.md).
