# @conferencesuite/next

## 0.1.0

### Minor Changes

- 69059ac: New package: `@conferencesuite/next`. `createSuiteProxy` / `updateSession` keep the Supabase session fresh in Next's proxy (shared-cookie domain from config or the organisation's base URL, optional route protection), and `createSuiteServerClient` / `getSuiteUser` read it in Server Components, Route Handlers and Server Actions.

### Patch Changes

- Updated dependencies [8bd130d]
- Updated dependencies [f9e7b7f]
  - @conferencesuite/core@0.1.0
