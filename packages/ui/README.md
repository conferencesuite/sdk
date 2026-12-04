# @conferencesuite/ui

Accessible Conference Suite components (Tailwind + Ark UI), themed with `--cs-*` CSS variables.

> Pre-release (`0.x`): minor versions may contain breaking changes. See the
> [support policy](https://github.com/conferencesuite/sdk/blob/main/docs/support-policy.md).

Part of the [Conference Suite SDK](https://github.com/conferencesuite/sdk). Licensed under Apache-2.0.
Every rule (limits, pricing, paid state) lives in the Conference Suite's database; this package calls the API
and renders the answer.

Import from the package root: `import { ... } from "@conferencesuite/ui"`. The supported API is listed in [docs/public-api.md](../../docs/public-api.md); deep imports (`@conferencesuite/ui/<path>`) keep working until 1.0 but are internal.
