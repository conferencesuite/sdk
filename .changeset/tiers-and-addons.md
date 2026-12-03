---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
---

Registration reads the suite's catalog: organisation-defined tiers and add-ons, access codes, quantity limits and sold-out states, with checkout by `tier_offer_id`, `addons` and `code`. There are no roles: `REGISTRATION_ROLES`, `roleLabel` and the role select are gone, sign-up and proposal forms no longer ask for one. Adds `CatalogPicker` and `core/registration/catalog`. Builds with tsdown on TypeScript 7.
