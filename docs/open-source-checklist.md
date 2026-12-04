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
- [ ] Lawyer review: `LICENSE` choice, `CLA.md`, `TRADEMARKS.md`
- [x] Contact method filled in `CODE_OF_CONDUCT.md`
- [ ] Role mailboxes for security and conduct reports; decide whether `SECURITY.md` also lists one
- [ ] Turn on private vulnerability reporting (needs the repository to be public or on a paid plan)
- [ ] Branch protection / ruleset on `main` (needs the repository to be public or on a paid plan)
- [ ] npm organization, scope and trusted publishing (see the npm checklist in the planning issues)

## Needs the code
- [x] Extraction with history, then the history read for private data: no secrets or keys; customer names and the real org id
      were scrubbed from all 13 commits before they were brought in. Author emails were rewritten to the GitHub noreply address on 2026-12-03 (#37).
- [x] Dependency license audit in CI (`yarn licenses`: 16 production packages, all allowed). Copied code and fonts checked 2026-12-04 (#10): no fonts or binaries shipped, no third-party snippets; the owner signs off
- [ ] Contract test against the suite; `openapi/` published under the same license
- [ ] Changesets and the release workflow working end to end on a prerelease: workflow, publish script and docs are written (docs/releasing.md). The first run (0.1.0) failed because npm rejects provenance from a private repository; it now publishes without provenance until the repository is public (`PUBLISH_PROVENANCE`, see docs/releasing.md). Tick when 0.1.0 is on npm with tags and releases
- [x] Cross-browser axe in CI (Chrome, Firefox, WebKit): harness built (docs/testing.md), the three jobs pass on every PR
