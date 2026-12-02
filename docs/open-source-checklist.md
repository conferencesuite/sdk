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
- [ ] Role mailboxes for security and conduct reports; fill the contact in `CODE_OF_CONDUCT.md`
      (`[INSERT CONTACT METHOD]`) and decide whether `SECURITY.md` also lists one
- [ ] Turn on private vulnerability reporting (needs the repository to be public or on a paid plan)
- [ ] Branch protection / ruleset on `main` (needs the repository to be public or on a paid plan)
- [ ] npm organization, scope and trusted publishing (see the npm checklist in the planning issues)

## Needs the code
- [ ] Extraction with history, then read the history for private data (secrets, price ids, customer
      names, private URLs)
- [ ] Dependency license audit in CI; no copied code or fonts without a compatible license
- [ ] Contract test against the suite; `openapi/` published under the same license
- [ ] Changesets and the release workflow working end to end on a prerelease
- [ ] Cross-browser axe in CI (Chrome, Firefox, WebKit)
