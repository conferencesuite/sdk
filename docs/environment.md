# Environment setup

## Variables

The SDK reads nothing from the environment itself. Your site's config file does, and passes the values in. Next.js exposes
only variables that start with `NEXT_PUBLIC_` to the browser, so those are the names used here.

| Variable | Required | What it is |
|---|---|---|
| `NEXT_PUBLIC_ORG` | yes | The organization's short name, from Settings > Short name. |
| `NEXT_PUBLIC_SUITE_URL` | no | The suite's address. Default `https://www.conferencesuite.net`. Use that exact host: browsers do not follow redirects on CORS preflight requests. |
| `NEXT_PUBLIC_COOKIE_DOMAIN` | no | Share one sign-in across subdomains (`example.org` covers `www.example.org` and `2027.example.org`). Leave it unset to derive it from the organization's base URL. |
| `NEXT_PUBLIC_REGISTRATION_FORM_ID` | for registration | The organization's registration form (the one with a payment field), by id or short name. |

There is no secret in this list and none belongs there. The SDK never holds a Stripe secret key or a Supabase service key; the
suite does all of that. The browser does receive the suite's public database address and publishable key (it must), so the
data is protected by the database's row-level rules, not by hiding them.

## Dynamic sites (Next.js and other server-rendered sites)

1. Set the variables above in your host's environment (`.env.local` for development; the host's settings for deploys).
   Next.js bakes `NEXT_PUBLIC_*` values in **at build time**: change one and rebuild.
2. In the suite, set the organization's **base URL** to your site's address. This is what the suite's CORS rules and the
   shared cookie use. Subdomains are covered: `https://example.org` covers `https://2027.example.org`.
3. Add `proxy.ts` (see [Usage](usage.md#server-components-nextjs)) so the session refreshes on every page.
4. Local development: use a **test organization** in the suite, never a live one, and make sure its base URL matches the
   address your development site runs on (the suite only answers browsers on the base URL).

If the suite is unreachable, public pages still render; pages that need a session fail closed.

## Static sites

The components run in the browser, so a statically exported site works for sign-in, forms, registration and the schedule. Two
limits:

- Session refresh and protected routes need a server (`proxy.ts` and `getSuiteUser` are for Next.js servers). A static site
  signs people in in the browser.
- Variables are fixed at build time, as above.

## Payments

Registration checkout is Stripe's embedded checkout, opened by the SDK with the suite's publishable key. Your site needs no
Stripe key of its own. Stripe returns the person to `/payment` on your site; add a page that renders `PaymentStatus`:

```tsx
// app/payment/page.tsx
import { PaymentStatus } from "@conferencesuite/ui";
import { suiteConfig } from "../../suite.config";

export default async function Page({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  return <PaymentStatus config={suiteConfig} sessionId={session_id ?? null} />;
}
```

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Every request fails with a CORS error | The organization's base URL does not match your site's address, or `NEXT_PUBLIC_SUITE_URL` is not the canonical host. |
| "We could not reach the server" on every page | `NEXT_PUBLIC_ORG` is empty or misspelled; rebuild after fixing it. |
| Signed in on one subdomain, signed out on another | Set `NEXT_PUBLIC_COOKIE_DOMAIN` to the parent domain, on every site. |
| Registration shows closed or unavailable | That is the suite's answer: check the organization's registration window and plan. The SDK does not decide it. |
