# Architecture

The SDK is five packages. Three depend one way: `core` <- `react` <- `ui`. `next` adds Next.js helpers over `core`, and `elements` wraps the same logic as web components.

- `@conferencesuite/core` (`packages/core`): plain TypeScript, no React. API client, auth state machine,
  registration, forms and schedule logic, cookie-domain, schemas. Only `fetch` and an injected storage are assumed.
- `@conferencesuite/react` (`packages/react`): hooks over `core`.
- `@conferencesuite/ui` (`packages/ui`): Tailwind + Ark UI components over the hooks. They paint with daisyUI's `primary` and `base` colour variables, so your own daisyUI theme styles them, and `OrgTheme` replaces those variables with the colours the organization chose in the suite. A form's banner comes from the suite (`PublicForm.banner`) and `FormBanner` draws it. `@conferencesuite/elements` (`packages/elements`) is separate: Lit custom elements themed with `--cs-*` variables.
- **Config is the site's.** Nothing in the SDK reads `process.env`: the site builds a `SuiteConfig` (see
  `examples/next/suite.config.ts`) and passes it in. It holds the org's **short name** (`org`) and the suite's address,
  nothing else that identifies the org: the SDK asks the suite who `org` is (`resolveOrg`, `GET /api/org/by-name/{name}`)
  and gets the org id and the Supabase connection details back, so neither is written in a site's code. The answer is
  cached per page load in the browser and for ten minutes on a server; a lookup gives up after five seconds. The browser
  still sees the Supabase URL and publishable key (it needs them), so this is about not hard-coding them and rotating
  them in one place, not about secrecy; RLS protects the data. Without the suite, public pages of a Next site still
  render (no session refresh) and protected paths fail closed.
- **No business rules.** Limits, pricing, paid state and guards are decided by the Conference Suite's database; the SDK
  calls the API and renders the answer.
- Sessions use `@supabase/ssr`'s framework-neutral `createBrowserClient` with explicit cookie handlers, pinned to one
  version so every site writes and reads the same cookie format.
- Errors normalize to `{ message, code? }` at the client boundary.
- Accessibility is a gate: a component ships only with axe and keyboard tests passing.

Deep imports are the public surface for now (`@conferencesuite/core/registration/types`); a curated index per package
comes before 1.0.

## What is here

- `core/auth`, `core/cookie-domain`: sign-in and the shared session cookie (M1).
- `core/forms`: generic public-form calls (`getPublicForm`, `submitForm`) and the file-upload flow (`checkUploads`, `signUploads`, `uploadFiles`: check, submit, ask the suite for a signed upload URL per file, `PUT` the bytes there with exactly the headers returned, register; limits and the storage behind the URL are the suite's: the SDK holds no limit, bucket name or storage client, and only reports), shared by registration and proposals. A form is named by its id (UUID) or short name: `getPublicForm` asks the suite with either (it resolves a short name inside the org, old names included) and every later call uses the `id` it returned, so a rename cannot break an open page. The suite's upload endpoints take the id.
- `core/registration`: the catalog (`getCatalog`: tiers, add-ons, access codes, the window; labels come from the organisation's data, there are no roles), the selection and its total (`catalog.ts`), the registration form, draft, member prefill, typed guard errors. Checkout sends `tier_offer_id`, `addons` and `code`; the suite decides what is allowed.
- `core/schedule`: public schedule fetch (ETag), filters and search, agenda conflicts, local-first agenda with 3-way merge, time zones, theme variables (M3c).
- `react/`: `AuthProvider`, `useRegistration`, `useSchedule`, `useAgenda`, `useStableConfig`, `useMediaQuery`.
- `next/`: `@conferencesuite/next`: `proxy` (session refresh and optional route protection, uses the shared-cookie domain) and `server` (a Supabase client and `getSuiteUser` for Server Components); the only package that imports `next`.
- `core/theme` and `react/useOrgTheme`: the org's colours (`orgThemeVars`: only a `#rrggbb` is ever written into a style; an incomplete theme is ignored whole) applied to `<html>` for the lifetime of `OrgTheme`.
- Banners: `PublicForm.banner` is the banner the suite chose for the form (its own, the conference's, or none). `ProposalForm` and the details step of `RegistrationForm` show it as the first thing in the card: edge to edge, rounded at the top only, with space only below it, and not selectable or draggable.
- `ui/`: `SuiteAuth`/`AuthDialog`, `RegistrationForm` (details, then `CatalogPicker`: tiers, add-ons with quantity steppers, access code, total; then payment)/`PaymentStatus`/`CheckoutMount`, `ProposalForm` (any public form except one with a payment field; file fields are checked with the suite when picked and uploaded after the answers are saved, with progress announced in a polite live region and a retry for files that failed; Bearer when signed in), `SchedulePage` (grid, agenda, dialog, print), small badges and CTAs that read the suite's state.
