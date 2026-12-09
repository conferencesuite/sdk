---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
---

Entry history. The suite now keeps the earlier versions of an entry (and their files) when someone saves a form again. New: `getEntryHistory` (core), `useEntryHistory` (react) and `EntryHistory` (ui) show a signed-in person's entry and its versions.

File uploads register the `key` the suite signed (`<org>/<submission>/<slot>`, with `v<n>/` for a later version of the entry), so a new file never overwrites an earlier version's. This needs a suite from 2026-12-10 or later; 0.4.x keeps working against it.
