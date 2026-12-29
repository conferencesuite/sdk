# @conferencesuite/elements

## 0.11.0

### Minor Changes

- d30fb47: Every message that tells someone to expect an email now says it comes from conferencesuite.net and to check spam and junk folders. New in core: `EMAIL_FROM_DOMAIN`, `SPAM_HINT`. `AuthNotice` no longer auto-dismisses those notices.

### Patch Changes

- Updated dependencies [d30fb47]
  - @conferencesuite/core@0.11.0

## 0.10.0

### Minor Changes

- faad65a: `<cs-registration>` now takes the whole registration on your page instead of linking out: details and the form's questions, tiers and add-ons, access codes, Stripe's embedded checkout, the confirmation when Stripe returns, and the registered view with more add-ons. Give it `form`; the old status-and-link view is the `compact` attribute (which keeps `register-href`). `<cs-schedule>` gains day tabs, search and track/room filters, a session dialog, "My schedule" bookmarks that sync when signed in, the viewer's time zone, calendar feeds and a print layout. `<cs-auth>` has `show()`, and the elements on a page share one session. New events `cs-checkout`, `cs-registered` and `cs-sign-in-request`.

## 0.9.0

### Patch Changes

- Updated dependencies [1c92a3b]
  - @conferencesuite/core@0.9.0

## 0.8.0

### Minor Changes

- 49677af: New package: `<cs-auth>`, `<cs-schedule>` and `<cs-registration>` web components (Lit) for plain HTML, WordPress and Vue sites, themed with `--cs-*` variables or `theme="org"`, served from jsDelivr. The build also ships self-contained files in `dist/cdn/`.

### Patch Changes

- Updated dependencies [8ce1f23]
  - @conferencesuite/core@0.8.0
