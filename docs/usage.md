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

export function Banner() {
  const state = useRegistrationState(suiteConfig); // null while loading
  // The suite's answer: "open", "opens_soon", "closed" or "unavailable". Word it; do not recompute it.
  if (!state) return null;
  return <p>{state.kind === "open" ? "Registration is open" : "Registration is not open right now"}</p>;
}
```

Small ready-made pieces exist too: `RegistrationCta`, `RegistrationBadge`, `RegistrationDate`, `ScheduleBadge`.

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
