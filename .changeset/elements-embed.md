---
"@conferencesuite/elements": minor
---

`<cs-registration>` now takes the whole registration on your page instead of linking out: details and the form's questions, tiers and add-ons, access codes, Stripe's embedded checkout, the confirmation when Stripe returns, and the registered view with more add-ons. Give it `form`; the old status-and-link view is the `compact` attribute (which keeps `register-href`). `<cs-schedule>` gains day tabs, search and track/room filters, a session dialog, "My schedule" bookmarks that sync when signed in, the viewer's time zone, calendar feeds and a print layout. `<cs-auth>` has `show()`, and the elements on a page share one session. New events `cs-checkout`, `cs-registered` and `cs-sign-in-request`.
