---
"@conferencesuite/next": minor
---

New package: `@conferencesuite/next`. `createSuiteProxy` / `updateSession` keep the Supabase session fresh in Next's proxy (shared-cookie domain from config or the organisation's base URL, optional route protection), and `createSuiteServerClient` / `getSuiteUser` read it in Server Components, Route Handlers and Server Actions.
