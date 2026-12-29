# @conferencesuite/ui

## 0.11.0

### Minor Changes

- d30fb47: Every message that tells someone to expect an email now says it comes from conferencesuite.net and to check spam and junk folders. New in core: `EMAIL_FROM_DOMAIN`, `SPAM_HINT`. `AuthNotice` no longer auto-dismisses those notices.

### Patch Changes

- Updated dependencies [d30fb47]
  - @conferencesuite/core@0.11.0
  - @conferencesuite/react@0.11.0

## 0.9.0

### Minor Changes

- 1c92a3b: `ProposalForm` and `RegistrationForm` show the form's banner (the suite's `banner` on `GET /api/form`) as the first thing in the form card: edge to edge, rounded at the top only, with space only below it, and not selectable or draggable. A form without a banner looks as before. core: `PublicForm.banner` and the `FormBanner` type.

### Patch Changes

- Updated dependencies [1c92a3b]
  - @conferencesuite/core@0.9.0
  - @conferencesuite/react@0.9.0

## 0.8.0

### Minor Changes

- 8ce1f23: Org themes reach the components. The org's colours (chosen in the suite's organization settings) are now part of the resolved config (`theme`), `orgThemeVars` turns them into daisyUI variables, and `<OrgTheme config={...} />` (or `useOrgTheme`) paints every SDK component on the page with them. Opt in: a site with its own look simply leaves it out. `mode="full"` also takes the org's page, card and text colours.

### Patch Changes

- Updated dependencies [8ce1f23]
  - @conferencesuite/core@0.8.0
  - @conferencesuite/react@0.8.0

## 0.7.0

### Minor Changes

- b6e16e2: Registration: the payer's answers travel with the checkout request (`createFormCheckout`'s optional `answers`). The suite holds them with the Stripe session and saves the entry when Stripe reports it complete, so a payer sent to a bank-transfer instructions page who never returns still leaves their entry. An older suite ignores the field and the entry is saved on return, as before.

### Patch Changes

- Updated dependencies [b6e16e2]
  - @conferencesuite/core@0.7.0
  - @conferencesuite/react@0.7.0

## 0.6.0

### Minor Changes

- 93e550c: Add-ons apart from registration. `RegistrationForm` takes a `formId` for a second form, such as excursions; a
  payment field that sells only add-ons skips the tier choice and the registration window, for guests and
  registered people alike. The field's `sells`, `addonIds` and `maxPerAddon` are honoured (`catalogForField`), and
  the new `not_sold_here` and `addon_unavailable` refusals have messages. Needs the suite's add-on forms release.

### Patch Changes

- Updated dependencies [93e550c]
- Updated dependencies [4e99d07]
  - @conferencesuite/core@0.6.0
  - @conferencesuite/react@0.6.0

## 0.5.1

### Patch Changes

- a80ea77: Embedded checkout works with `@stripe/stripe-js` 10 (which renamed `initEmbeddedCheckout` to `createEmbeddedCheckoutPage`) and still with 5: the peer range is now `^5 || ^10`, and the checkout uses whichever name the loaded Stripe.js has. `core` moves to `@supabase/supabase-js` 2.120.0.
- Updated dependencies [a80ea77]
  - @conferencesuite/core@0.5.1

## 0.5.0

### Minor Changes

- af7d894: Entry history. The suite now keeps the earlier versions of an entry (and their files) when someone saves a form again. New: `getEntryHistory` (core), `useEntryHistory` (react) and `EntryHistory` (ui) show a signed-in person's entry and its versions.
  
  File uploads register the `key` the suite signed (`<org>/<submission>/<slot>`, with `v<n>/` for a later version of the entry), so a new file never overwrites an earlier version's. This needs a suite from 2026-12-10 or later; 0.4.x keeps working against it.

### Patch Changes

- Updated dependencies [af7d894]
  - @conferencesuite/core@0.5.0
  - @conferencesuite/react@0.5.0

## 0.4.0

### Minor Changes

- cfe516b: Forms can be named by short name as well as by id: `registrationFormId`, `getPublicForm`, `submitForm`, `ProposalForm`'s `formId` and `useSuiteForm` accept either. The first load resolves the name through the suite and the SDK uses the returned `id` afterwards (file checks, uploads, drafts), so renaming a form cannot break an open page. `PublicForm` gains `short_name`. `PaymentStatus` now resolves the form first, so its saved draft is found whichever way the form is named.
- cfe516b: File uploads use the suite's signed-URL flow instead of the Supabase storage bucket: after the answers are saved, `POST /api/form/upload/sign` returns one upload URL per file and the browser `PUT`s the bytes there (with real byte progress), then the files are registered as before. The SDK no longer touches storage directly and holds no limits. `uploadFiles` now takes `formId` and no `storage` (breaking, pre-1.0), `onProgress` receives an `UploadProgress`, and `signUploads` is new. `useSuiteForm` also returns `retryFiles`. `ProposalForm` announces progress, lists each failed file with the suite's reason, and offers "Try these files again".

### Patch Changes

- cfe516b: Declare the `@supabase/supabase-js` peer dependency that `@conferencesuite/react` needs, so installs no longer warn.
- Updated dependencies [cfe516b]
- Updated dependencies [cfe516b]
  - @conferencesuite/core@0.4.0
  - @conferencesuite/react@0.4.0

## 0.3.0

### Minor Changes

- 66fd0b5: File fields on public forms. `ProposalForm` now renders a form's `dropzone` fields instead of linking to the suite: the file is checked with the suite when picked (`checkUploads`), stored after the answers are saved and registered (`uploadFiles`), and every limit and message comes from the suite. Signed-out people on a members-only form see "Sign in to attach files". `useSuiteForm` gains `checkFiles`, and `submit` takes the files and reports which were saved. Only a payment field still opens the form on the suite.

### Patch Changes

- 7ab4ee0: The schedule's loading state reserves most of a screen, so the page below no longer jumps when the schedule arrives (Lighthouse layout shift 0.67 on desktop).
- Updated dependencies [66fd0b5]
  - @conferencesuite/core@0.3.0
  - @conferencesuite/react@0.3.0

## 0.2.0

### Minor Changes

- b0a1369: Configure the SDK with the org's short name. **Breaking:** `SuiteConfig` loses `orgId`, `supabaseUrl` and `supabaseKey` and gains `org` (the short name from Settings). The SDK asks the suite who the org is (`resolveOrg`, `GET /api/org/by-name/{name}`) and gets the org id and the Supabase connection details back, so none of them sit in a site's code or environment. Functions that call the suite now take a `ResolvedConfig` from `resolveOrg` (components and hooks do this themselves), `useOrgConfig` is new, and `createSuiteServerClient` and the proxy resolve the org for you (cached for ten minutes; without the suite, public pages still render and protected paths fail closed). Local "my schedule" picks are stored under the short name now, so picks saved by an earlier build on a device are not carried over. Needs a suite that has the endpoint.

### Patch Changes

- Updated dependencies [b0a1369]
  - @conferencesuite/core@0.2.0
  - @conferencesuite/react@0.2.0

## 0.1.0

### Minor Changes

- 8bd130d: Add a curated root entry to `core`, `react` and `ui`: `import { ... } from "@conferencesuite/core"` exports the supported API, listed in `docs/public-api.md` and enforced by a test. Deep imports keep working until 1.0 but are now documented as internal.
- f9e7b7f: Registration reads the suite's catalog: organisation-defined tiers and add-ons, access codes, quantity limits and sold-out states, with checkout by `tier_offer_id`, `addons` and `code`. There are no roles: `REGISTRATION_ROLES`, `roleLabel` and the role select are gone, sign-up and proposal forms no longer ask for one. Adds `CatalogPicker` and `core/registration/catalog`. Builds with tsdown on TypeScript 7.

### Patch Changes

- Updated dependencies [8bd130d]
- Updated dependencies [f9e7b7f]
  - @conferencesuite/core@0.1.0
  - @conferencesuite/react@0.1.0
