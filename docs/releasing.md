# Releasing

Packages: `@conferencesuite/core`, `@conferencesuite/react`, `@conferencesuite/ui`, `@conferencesuite/elements` (and `@conferencesuite/next` when it
lands). All are published to public npm with `"access": "public"` and **provenance**, from GitHub Actions only.

## The flow

1. Every pull request that changes a published package includes a changeset (`yarn changeset`). Say in it which suite API
   contract the change targets when that changes (see [support-policy.md](support-policy.md)).
2. CI (`.github/workflows/ci.yml`) runs on every push to `main`: types, unit tests, build, tree-shaking, licence audit, and
   the browser tests in Chromium, Firefox and WebKit. The secret scan runs alongside.
3. **Only when CI has passed on that commit**, `.github/workflows/release.yml` runs (`workflow_run`):
   - with pending changesets it opens or updates the **"Version packages"** pull request (versions and changelogs);
   - when that pull request is merged and CI passes again, it publishes every package whose version is not on npm yet
     (`scripts/publish.mjs`: `yarn pack`, then `npm publish --provenance`), pushes the git tags and creates the GitHub releases.
4. Tags and releases are made by the workflow, never by hand. Commits and tags it pushes are signed by GitHub and
   attributed to the bot.
5. The contract test (`yarn test:contract`, see [testing.md](testing.md)) runs in CI on every push to `main`, so a failing contract test blocks the release like any other check.

`yarn release:dry-run` builds and shows what would be published, without publishing anything.

## First-time setup (the owner does this once)

Trusted publishing needs each package to exist on npm first, so the first publish is a manual placeholder:

```sh
npm login                      # the account that owns the conferencesuite org, 2FA on
yarn install --immutable
yarn release:dry-run           # lists the three packages; publishes nothing
yarn build && node scripts/publish.mjs   # publishes 0.0.0 of every package (provenance is added only in CI)
```

Then, for each of the three packages on npmjs.com: *Settings → Trusted publisher → GitHub Actions* with organization
`conferencesuite`, repository `sdk`, workflow filename `release.yml`, no environment. Also:

- GitHub: *Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests"* (for the version PR).
- The release workflow needs no `NPM_TOKEN`. If trusted publishing is ever unavailable, add a granular automation token limited
  to the scope as the `NPM_TOKEN` secret and set `NODE_AUTH_TOKEN` in the publish step; remove it again afterwards.

The first release is `0.1.0` (a pending changeset is a minor bump from `0.0.0`).

Provenance is requested by `scripts/publish.mjs` whenever it runs in GitHub Actions (npm rejects it from a private repository, so versions 0.1.0 to 0.4.0 were published without it; it is on from the first release after the repository went public, 2026-12-05). `PUBLISH_PROVENANCE=false` is the opt-out for a private or forked run. It is deliberately not in the
packages' `publishConfig`: npm would then demand it on every publish, and a local publish has no CI provider to attest.

## Known limits

- Pull requests opened by the workflow's token do not trigger CI. That is fine for the version PR (it only bumps versions
  and changelogs), but a branch rule that requires status checks on it needs a GitHub App or PAT for the action instead.
- `workflow_run` workflows run from the default branch's copy of `release.yml`.
