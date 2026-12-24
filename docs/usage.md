# Usage examples

All examples assume the [configuration](getting-started.md#configure) and the `SuiteAuth` wrapper are in place. Import from
the package root (`@conferencesuite/ui`); paths below the root are internal until 1.0.

## Sign in and sign up

```tsx
import { AuthButton } from "@conferencesuite/ui";

<AuthButton />   // "Sign in" when signed out, the account menu when signed in
```

To open the dialog yourself, use the hook:

```tsx
"use client";
import { useAuth } from "@conferencesuite/react";

export function Gate() {
  const auth = useAuth();
  return auth.user ? <p>Signed in</p> : <button onClick={() => auth.open("signup")}>Create an account</button>;
}
```

The suite decides what an email means: sign in, sign up, or an account from another organization that you can add here.
The dialog handles all three.

## A proposal, or any public form

A form is named by its id or its short name; both keep working after a rename.

```tsx
import { ProposalForm } from "@conferencesuite/ui";

<ProposalForm
  config={suiteConfig}
  formId="abstracts"
  fallbackUrl="https://www.conferencesuite.net/form/abstracts"
/>
```

Signed-in people submit under their account and the suite emails a confirmation. Guests give their details; an email that
already has an account is asked to sign in first. File fields upload straight to storage through links the suite signs, with
progress and a retry for any file that fails. A form with a payment field falls back to `fallbackUrl`.

## Your banner

If the organizer has set a banner (a conference banner, or one for this form), `ProposalForm` and `RegistrationForm` (its
details step) show it as the first thing in the form's card. There is nothing to configure:

- it spans the card edge to edge, with rounded corners at the top and no margin except below it;
- it cannot be selected, dragged or long-pressed, so it behaves like part of the page, not a picture to pick up;
- its description is read by screen readers, unless the organizer marked it decorative (an empty description);
- a form with no banner looks exactly as before.

The recommended size is 1600 by 400 (PNG, JPEG or WebP, up to 2 MB). A banner of another shape is shown whole, not cropped.
To draw it yourself, read `banner` (`{ url, alt }` or `null`) from `useSuiteForm(...).load.form`, or from `getPublicForm` in `core`.

## Your colours

The organizer chooses the conference's colours in the suite. Add `<OrgTheme config={suiteConfig} />` once, near the top of
the app, and every SDK component is painted with them (the suite only stores colours that meet WCAG AA contrast).

```tsx
<OrgTheme config={suiteConfig} />               // the accent colour and the text on it
<OrgTheme config={suiteConfig} mode="full" />   // also the page, card and text colours
```

Without it the components use your own daisyUI theme. In a hook: `useOrgTheme(config, mode)`. Without React:
`orgThemeVars(theme, mode)` gives you the CSS variables to set yourself.

## A person's entry and its history

Saving a form again keeps the earlier version and its files. Show them:

```tsx
import { EntryHistory } from "@conferencesuite/ui";

<EntryHistory config={suiteConfig} formId="abstracts" />
```

It shows nothing to a guest (only an account has a history) and nothing until there is an entry.

## The schedule

```tsx
import { SchedulePage } from "@conferencesuite/ui";

<SchedulePage config={suiteConfig} />
```

Grid and agenda views, filters and search, a personal agenda that works signed out and merges when the person signs in, and
a print layout.

## Registration state in your own UI

```tsx
"use client";
import { useRegistrationState } from "@conferencesuite/react";

export function RegistrationNotice() {
  const state = useRegistrationState(suiteConfig); // null while loading
  // The suite's answer: "open", "opens_soon", "closed" or "unavailable". Word it; do not recompute it.
  if (!state) return null;
  return <p>{state.kind === "open" ? "Registration is open" : "Registration is not open right now"}</p>;
}
```

Small ready-made pieces exist too: `RegistrationCta`, `RegistrationBadge`, `RegistrationDate`, `ScheduleBadge`.

## Web components (no React)

For a site that is not React (plain HTML, WordPress, Vue), `@conferencesuite/elements` gives you custom elements:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@conferencesuite/elements"></script>

<cs-registration org="YOUR-SHORT-NAME" register-href="/register" theme="org"></cs-registration>
<cs-schedule org="YOUR-SHORT-NAME" theme="org"></cs-schedule>
<cs-auth org="YOUR-SHORT-NAME"></cs-auth>
```

`theme="org"` uses the organizer's colours. The attributes, events and theming variables are in the
[package README](../packages/elements/README.md).

## Server Components (Next.js)

```ts
// proxy.ts: keeps the session fresh and protects paths
import { createSuiteProxy } from "@conferencesuite/next/proxy";
import { suiteConfig } from "./suite.config";

export const proxy = createSuiteProxy(suiteConfig, { protect: { paths: ["/account"], redirectTo: "/" } });
```

```ts
// in a Server Component
import { getSuiteUser } from "@conferencesuite/next/server";
const user = await getSuiteUser(suiteConfig);
```

## Without React

`@conferencesuite/core` is plain TypeScript. It needs `fetch` and nothing else.

```ts
import { getEntryHistory, getPublicForm, resolveOrg, submitForm } from "@conferencesuite/core";

const config = await resolveOrg(suiteConfig);
const form = await getPublicForm(config, "abstracts");
await submitForm(config, { formId: form.id, data: [{ id: "title", title: "Title", value: "Hello" }] }, { token });
const versions = await getEntryHistory(config, form.id, { token });
```

`config` here is the resolved configuration: `const config = await resolveOrg(suiteConfig)`. Every call that needs a signed-in person
takes their access token.

## Errors

Every failure is a `SuiteError` with a readable `message` and, where the suite gives one, a `code` (`account_exists`,
`registration_closed`, `sold_out`, ...). Show the message; branch on the code only when you need to.
