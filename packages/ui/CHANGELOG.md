# @conferencesuite/ui

## 0.1.0

### Minor Changes

- 8bd130d: Add a curated root entry to `core`, `react` and `ui`: `import { ... } from "@conferencesuite/core"` exports the supported API, listed in `docs/public-api.md` and enforced by a test. Deep imports keep working until 1.0 but are now documented as internal.
- f9e7b7f: Registration reads the suite's catalog: organisation-defined tiers and add-ons, access codes, quantity limits and sold-out states, with checkout by `tier_offer_id`, `addons` and `code`. There are no roles: `REGISTRATION_ROLES`, `roleLabel` and the role select are gone, sign-up and proposal forms no longer ask for one. Adds `CatalogPicker` and `core/registration/catalog`. Builds with tsdown on TypeScript 7.

### Patch Changes

- Updated dependencies [8bd130d]
- Updated dependencies [f9e7b7f]
  - @conferencesuite/core@0.1.0
  - @conferencesuite/react@0.1.0
