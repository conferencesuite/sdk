# Conference Suite SDK

Client libraries and UI for sites that run on the [Conference Suite](https://www.conferencesuite.net):
sign-in, registration, forms, schedule and recordings, themed through CSS variables.

> **Status: pre-release.** This repository is private while the first packages are extracted from the
> sites that prove them. It becomes public (Apache-2.0) once the checklist in `docs/open-source-checklist.md`
> is done.

## How it fits

The Conference Suite keeps every rule (limits, pricing, paid state, guards) in its database. The SDK is
a thin client: it calls the suite's API with the public key and the signed-in person's token, and renders
what the database decided. It holds no secrets and no business rules.

| Package (planned) | What it is |
|---|---|
| `@conferencesuite/core` | Plain TypeScript: API client, auth state machine, registration and schedule logic, schemas |
| `@conferencesuite/react` | Hooks over `core` |
| `@conferencesuite/ui` | Accessible components (Tailwind + Ark UI), themed with `--cs-*` variables |
| `@conferencesuite/next` | Session and proxy helpers for Next.js |
| `openapi/` | The published API contract |

## License

[Apache-2.0](LICENSE). The names and logos are not licensed: see [TRADEMARKS.md](TRADEMARKS.md).
Contributions need a signed [CLA](CLA.md): see [CONTRIBUTING.md](CONTRIBUTING.md).
Security reports: [SECURITY.md](SECURITY.md).
