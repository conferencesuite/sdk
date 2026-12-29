# @conferencesuite/next

## 0.11.0

### Patch Changes

- Updated dependencies [d30fb47]
  - @conferencesuite/core@0.11.0

## 0.9.0

### Patch Changes

- Updated dependencies [1c92a3b]
  - @conferencesuite/core@0.9.0

## 0.8.0

### Minor Changes

- 8ce1f23: Org themes reach the components. The org's colours (chosen in the suite's organization settings) are now part of the resolved config (`theme`), `orgThemeVars` turns them into daisyUI variables, and `<OrgTheme config={...} />` (or `useOrgTheme`) paints every SDK component on the page with them. Opt in: a site with its own look simply leaves it out. `mode="full"` also takes the org's page, card and text colours.

### Patch Changes

- Updated dependencies [8ce1f23]
  - @conferencesuite/core@0.8.0

## 0.7.0

### Minor Changes

- b6e16e2: Registration: the payer's answers travel with the checkout request (`createFormCheckout`'s optional `answers`). The suite holds them with the Stripe session and saves the entry when Stripe reports it complete, so a payer sent to a bank-transfer instructions page who never returns still leaves their entry. An older suite ignores the field and the entry is saved on return, as before.

### Patch Changes

- Updated dependencies [b6e16e2]
  - @conferencesuite/core@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [93e550c]
- Updated dependencies [4e99d07]
  - @conferencesuite/core@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [af7d894]
  - @conferencesuite/core@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [cfe516b]
- Updated dependencies [cfe516b]
  - @conferencesuite/core@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [66fd0b5]
  - @conferencesuite/core@0.3.0

## 0.2.0

### Minor Changes

- b0a1369: Configure the SDK with the org's short name. **Breaking:** `SuiteConfig` loses `orgId`, `supabaseUrl` and `supabaseKey` and gains `org` (the short name from Settings). The SDK asks the suite who the org is (`resolveOrg`, `GET /api/org/by-name/{name}`) and gets the org id and the Supabase connection details back, so none of them sit in a site's code or environment. Functions that call the suite now take a `ResolvedConfig` from `resolveOrg` (components and hooks do this themselves), `useOrgConfig` is new, and `createSuiteServerClient` and the proxy resolve the org for you (cached for ten minutes; without the suite, public pages still render and protected paths fail closed). Local "my schedule" picks are stored under the short name now, so picks saved by an earlier build on a device are not carried over. Needs a suite that has the endpoint.

### Patch Changes

- Updated dependencies [b0a1369]
  - @conferencesuite/core@0.2.0

## 0.1.0

### Minor Changes

- 69059ac: New package: `@conferencesuite/next`. `createSuiteProxy` / `updateSession` keep the Supabase session fresh in Next's proxy (shared-cookie domain from config or the organisation's base URL, optional route protection), and `createSuiteServerClient` / `getSuiteUser` read it in Server Components, Route Handlers and Server Actions.

### Patch Changes

- Updated dependencies [8bd130d]
- Updated dependencies [f9e7b7f]
  - @conferencesuite/core@0.1.0
