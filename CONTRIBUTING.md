# Contributing

Thanks for helping. This SDK is a thin client for the Conference Suite API, so a few rules are firmer
than in most projects.

## Before you open a pull request

1. **Sign the CLA.** Every contributor signs the [Contributor License Agreement](CLA.md) once. A bot
   comments on your first pull request with a one-line way to sign. We can't merge without it.
2. **Open an issue first** for anything bigger than a fix, so we can agree on the shape.
3. **Work on a branch** and open the pull request against `main`. Nothing is committed to `main` directly.

## What belongs here, and what doesn't

- **No business rules.** Registration limits, plan limits, pricing, paid state and guards are decided
  by the suite's database. The SDK calls the API and renders the answer. A change that copies a rule
  into the SDK will be declined: ask for the rule on the server side instead.
- **No secrets, no personal data, no real customer or event names** in code, tests, fixtures, issues or
  commit messages. Use obviously fake data (`ada@example.com`).
- **Errors** normalize to `{ message, code? }` at the client boundary.
- **Accessibility is a gate, not a goal.** A component ships only with axe and keyboard tests passing,
  in light and dark, on Chrome, Firefox and WebKit. Fix the accessibility gaps you find in what you touch.
- **Layers point one way:** `core` (plain TypeScript) <- `react` (hooks) <- `ui` (components).
  `core` has no React or DOM assumptions beyond `fetch` and an injected storage.

## Pull request checklist

- [ ] CLA signed
- [ ] Tests added or updated, and they pass
- [ ] axe and keyboard tests for any UI change
- [ ] No business rule, secret or personal data added
- [ ] A changeset (`yarn changeset`) for anything that changes a published package

## Security

Don't open a public issue for a vulnerability. See [SECURITY.md](SECURITY.md).

## Conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
