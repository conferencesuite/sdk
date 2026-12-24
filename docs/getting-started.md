# Getting started

The Conference Suite SDK puts a conference's sign-in, registration, forms, schedule and recordings on your own site. Every rule
(limits, prices, who has paid, what is open) lives in the Conference Suite; the SDK asks the suite and shows the answer. You
keep your own design, hosting and domain.

## What you need

- An organization in the Conference Suite, and its **short name** (Settings > Short name).
- A React 19 site. A Next.js site gets the most help (`@conferencesuite/next`); the plain TypeScript package
  (`@conferencesuite/core`) has no React dependency.
- Your site's address set as the organization's **base URL** in the suite. The suite only answers browsers on that
  address (and its subdomains); see [Environment setup](environment.md).

## Install

Pick your package manager. The three install the same packages.

**Yarn**

```sh
yarn add @conferencesuite/core @conferencesuite/react @conferencesuite/ui
yarn add @conferencesuite/next        # Next.js sites: session refresh and server helpers
yarn add @supabase/supabase-js @ark-ui/react @stripe/stripe-js lucide-react   # peer dependencies of the UI package
```

**npm**

```sh
npm install @conferencesuite/core @conferencesuite/react @conferencesuite/ui
npm install @conferencesuite/next     # Next.js sites: session refresh and server helpers
npm install @supabase/supabase-js @ark-ui/react @stripe/stripe-js lucide-react   # npm 7+ adds these on its own; harmless to list
```

**pnpm**

```sh
pnpm add @conferencesuite/core @conferencesuite/react @conferencesuite/ui
pnpm add @conferencesuite/next        # Next.js sites: session refresh and server helpers
pnpm add @supabase/supabase-js @ark-ui/react @stripe/stripe-js lucide-react   # peer dependencies of the UI package
```

CI here uses Yarn, so npm and pnpm are not part of the tested set (see [Compatibility](compatibility.md)).

**Peer dependencies.** The packages do not bundle `@supabase/supabase-js`, `@ark-ui/react`, `@stripe/stripe-js` or
`lucide-react`; your site provides them, so one copy is shared with the rest of your app. npm 7 and later installs them
for you. **Yarn and pnpm only warn** (Yarn's `YN0002`, "doesn't provide"), so add them yourself with the last command of your block, or
the build fails on a missing module. A site already has `react`, `react-dom` and (for `@conferencesuite/next`) `next`. Versions:

| Package | Peers |
|---|---|
| `@conferencesuite/core` | none |
| `@conferencesuite/react` | `@supabase/supabase-js` `^2.119.2`, `react` `^19` |
| `@conferencesuite/ui` | `@supabase/supabase-js` `^2.119.2`, `@ark-ui/react` `^5`, `@stripe/stripe-js` `^5 \|\| ^10`, `lucide-react` `>=0.400`, `react` and `react-dom` `^19` |
| `@conferencesuite/next` | `@supabase/supabase-js` `^2.119.2`, `next` `^15 \|\| ^16` |

None is optional. Stripe.js 10 renamed the embedded checkout call; the UI package uses whichever name your version has, so
5 and 10 both work.

The UI package uses Tailwind CSS and daisyUI classes. If your site already uses them, nothing more is needed. If it does not,
the example site shows a setup that keeps the SDK's styles from touching the rest of your page.

## Configure

One file builds the configuration; everything else imports it. It is the only place that reads the environment.

```ts
// suite.config.ts
import type { SuiteConfig } from "@conferencesuite/core";

export const suiteConfig: SuiteConfig = {
  org: process.env.NEXT_PUBLIC_ORG ?? "",
  suiteUrl: process.env.NEXT_PUBLIC_SUITE_URL || "https://www.conferencesuite.net",
};
```

Nothing in it is secret, and nothing in it is a database id. The SDK asks the suite who `org` is and gets the connection
details back.

## Wrap your site once

```tsx
// app/layout.tsx
import { SuiteAuth } from "@conferencesuite/ui";
import { suiteConfig } from "../suite.config";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SuiteAuth config={suiteConfig}>{children}</SuiteAuth>
      </body>
    </html>
  );
}
```

## Drop in a page

```tsx
// app/register/page.tsx
import { RegistrationForm } from "@conferencesuite/ui";
import { suiteConfig } from "../../suite.config";

export default function Page() {
  return <RegistrationForm config={suiteConfig} />;
}
```

That page shows the organization's tiers and add-ons, takes an access code, collects the details, and hands off to Stripe
checkout. Whether registration is open, full, closed, or already done for this person is decided by the suite.

## Your colours and your banner

Both are set by the organizer in the suite and reach your site on their own.

```tsx
// app/layout.tsx, next to SuiteAuth
import { OrgTheme, SuiteAuth } from "@conferencesuite/ui";

<SuiteAuth config={suiteConfig}>
  <OrgTheme config={suiteConfig} />   {/* optional: paints every SDK component in the org's colours */}
  {children}
</SuiteAuth>
```

`OrgTheme` is opt in; leave it out and the components use your own daisyUI theme. The form banner needs nothing from you:
when the organizer has set one for a form (or for the conference), `ProposalForm` and `RegistrationForm` show it across the top
of the form's card. See [Usage examples](usage.md#your-banner).

No React? [`@conferencesuite/elements`](../packages/elements/README.md) gives you `<cs-registration>`, `<cs-schedule>` and
`<cs-auth>` for any page that can load a script.

## Next

- [Usage examples](usage.md): sign-in, proposals and other forms, the schedule, a person's entry history, and using the
  core package without React.
- [Environment setup](environment.md): variables, CORS, shared sign-in, and dynamic versus static sites.
- [Compatibility](compatibility.md): what is tested, and on what.
- [Public API](public-api.md) and the [API reference](https://conferencesuite.github.io/sdk/).
