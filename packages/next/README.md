# @conferencesuite/next

Next.js helpers for the [Conference Suite SDK](https://github.com/conferencesuite/sdk): keep the signed-in session fresh in the
proxy, and read it on the server. Works with Next.js 15 (as `middleware.ts`) and 16 (as `proxy.ts`).

> Pre-release (`0.x`): minor versions may contain breaking changes. See the
> [support policy](https://github.com/conferencesuite/sdk/blob/main/docs/support-policy.md).

Licensed under Apache-2.0. Every rule lives in the Conference Suite's database; this package only keeps the browser and
the server on the same session.

## Keep the session fresh (`proxy.ts`)

```ts
import { createSuiteProxy } from "@conferencesuite/next/proxy";
import { suiteConfig } from "./suite.config";

export const proxy = createSuiteProxy(suiteConfig, {
  // optional: visitors who ask for these paths (and anything under them) are sent to redirectTo
  protect: { paths: ["/account"], redirectTo: "/" },
});

// Next reads `config` at build time, so the matcher has to be written out here, not imported:
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
```

On every request it lets Supabase rotate the token and writes the new cookies to the request (so Server Components see
them) and the response (so the browser keeps them). The cookie uses the organisation's shared domain
(`config.cookieDomain`, or derived from the organisation's `base_url`), so being signed in on one of the organisation's sites
signs the person in on the others. On a host outside that domain (localhost, previews) the cookie stays host-only.

## Read the session on the server

```ts
import { getSuiteUser } from "@conferencesuite/next/server";

const user = await getSuiteUser(suiteConfig); // verified with Supabase, or null
```

`createSuiteServerClient(config)` returns the Supabase client itself, with the organisation header the suite's row-level
security needs, for Server Components, Route Handlers and Server Actions.

Only the anon (publishable) key is ever used here, never a service-role key.
