---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
"@conferencesuite/next": minor
---

Configure the SDK with the org's short name. **Breaking:** `SuiteConfig` loses `orgId`, `supabaseUrl` and `supabaseKey` and gains `org` (the short name from Settings). The SDK asks the suite who the org is (`resolveOrg`, `GET /api/org/by-name/{name}`) and gets the org id and the Supabase connection details back, so none of them sit in a site's code or environment. Functions that call the suite now take a `ResolvedConfig` from `resolveOrg` (components and hooks do this themselves), `useOrgConfig` is new, and `createSuiteServerClient` and the proxy resolve the org for you (cached for ten minutes; without the suite, public pages still render and protected paths fail closed). Local "my schedule" picks are stored under the short name now, so picks saved by an earlier build on a device are not carried over. Needs a suite that has the endpoint.
