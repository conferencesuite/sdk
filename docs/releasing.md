# Releasing

*Plan: put in place when the first packages are extracted.*

1. Every pull request that changes a published package includes a changeset (`yarn changeset`).
2. Merging to `main` opens (or updates) a "Version packages" pull request with the changelog.
3. Merging that pull request publishes to npm from GitHub Actions **with provenance**
   (`npm publish --provenance`, `id-token: write`), using a granular automation token or trusted
   publishing, never a personal login.
4. A release is cut only after, on that commit: unit tests, axe on Chrome, Firefox and WebKit, the
   license check, the secret scan and the contract test against the current suite all pass.
5. Tags and GitHub releases are created by the workflow, not by hand.

Packages: `@conferencesuite/core`, `@conferencesuite/react`, `@conferencesuite/ui`,
`@conferencesuite/next`. Published with `"access": "public"`.
