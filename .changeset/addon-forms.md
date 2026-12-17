---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
---

Add-ons apart from registration. `RegistrationForm` takes a `formId` for a second form, such as excursions; a
payment field that sells only add-ons skips the tier choice and the registration window, for guests and
registered people alike. The field's `sells`, `addonIds` and `maxPerAddon` are honoured (`catalogForField`), and
the new `not_sold_here` and `addon_unavailable` refusals have messages. Needs the suite's add-on forms release.
