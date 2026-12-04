# Before this repository goes public

Done means checked here and the matching issue closed. The repository stays **private** until every
box is checked.

## Files and policy (no code needed)
- [x] `LICENSE` (Apache-2.0)
- [x] `NOTICE` (Copyright 2026 Tunji Productions LLC)
- [x] `TRADEMARKS.md` (draft)
- [x] `CONTRIBUTING.md`
- [x] `CLA.md` (draft) and the CLA workflow (`.github/workflows/cla.yml`)
- [x] `SECURITY.md`, `CODE_OF_CONDUCT.md`
- [x] Issue and pull request templates, `CODEOWNERS`, Dependabot
- [x] Secret scan workflow over the whole history
- [x] `docs/support-policy.md` and `docs/releasing.md` (drafts)

## Needs the owner
- [x] Lawyer review: `LICENSE` choice, `CLA.md`, `TRADEMARKS.md` (marked done by the owner 2026-12-04)
- [x] Contact method filled in `CODE_OF_CONDUCT.md`
- [x] Role mailboxes for security and conduct reports (marked done by the owner 2026-12-04)
- [ ] Turn on private vulnerability reporting (needs the repository to be public or on a paid plan)
- [ ] Branch protection / ruleset on `main` (needs the repository to be public or on a paid plan)
- [x] npm organization, scope and trusted publishing (0.1.0 published through the release workflow)

## Needs the code
- [x] Extraction with history, then the history read for private data: no secrets or keys; customer names and the real org id
      were scrubbed from all 13 commits before they were brought in. Author emails were rewritten to the GitHub noreply address on 2026-12-03 (#37).
- [x] Dependency license audit in CI (`yarn licenses`: 16 production packages, all allowed). Copied code and fonts checked 2026-12-04 (#10): no fonts or binaries shipped, no third-party snippets; signed off by the owner 2026-12-04
- [ ] Contract test against the suite; `openapi/` published under the same license
- [x] Changesets and the release workflow working end to end: 0.1.0 of all four packages published from `release.yml` on 2026-12-04 with tags and GitHub releases. The first attempt failed because npm rejects provenance from a private repository; it publishes without provenance until the repository is public (`PUBLISH_PROVENANCE`, docs/releasing.md)
- [x] Cross-browser axe in CI (Chrome, Firefox, WebKit): harness built (docs/testing.md), the three jobs pass on every PR
