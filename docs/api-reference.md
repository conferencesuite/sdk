# API reference

The public endpoints conference sites call are described in [`openapi/openapi.json`](../openapi/openapi.json) (OpenAPI 3.1) and rendered with Swagger UI from [`openapi/index.html`](../openapi/index.html). Once Pages is on, the page is `https://conferencesuite.github.io/sdk/`.

**Public only.** Administration, billing, platform and exports are not in it. The suite generates the file from an explicit allowlist (`PUBLIC_OPERATION_IDS` in the suite's `src/lib/contract/public.ts`): a new endpoint is private until someone adds it there, and tests in the suite and `yarn openapi:check` here refuse admin-looking routes. The SDK's own bootstrap call (`GET /api/org/by-name/{name}`) is deliberately not described: it is not a contract.

## Updating it

The suite owns the contract; this repo only publishes it.

1. In the suite: `yarn openapi` (writes `docs/openapi.public.json`; a test fails when it is stale).
2. Here: `node scripts/sync-openapi.mjs ../suite`, then `yarn openapi:check`, then open a PR.
3. Merging to `main` deploys the page (`.github/workflows/pages.yml`).

## One-time setup

Settings > Pages > Build and deployment > Source: **GitHub Actions**. Pages on a private repository needs a paid plan; the page is public the day the repository is.

The Swagger UI files come from jsDelivr at a pinned version with integrity hashes (`index.html`). To change the version, fetch the two files, recompute the `sha384` hashes and update both tags.
