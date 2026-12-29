# Public API

What is covered by semver. Each of `core`, `react` and `ui` has a root entry (`import { ... } from "@conferencesuite/core"`) that exports exactly the names below. A test in each package (`src/__tests__/public-api.test.ts`) fails when the runtime exports drift from this list, and the type exports are checked by `yarn typecheck`.

**Deep imports** (`@conferencesuite/core/registration/catalog`) keep working until 1.0, so existing code does not break, but anything not listed here is **internal**: it can change in any release. Importing a name that is in the index from its deep path is also supported until 1.0.

Adding a name is a minor bump; removing or changing one is a breaking change. Promote an internal name to public when someone has a real need; removing is much harder than adding.

## `@conferencesuite/core`

| Area | Names |
|---|---|
| Config, errors | `SuiteConfig` (`org` short name, `suiteUrl`, optional `cookieDomain`, `registrationFormId`), `resolveOrg`, `orgThemeVars`, `OrgThemeMode`, `ResolvedConfig` (what the calls below take; get it from `resolveOrg`, never build one by hand), `SuiteError`, `toSuiteError` |
| Email | `EMAIL_FROM_DOMAIN`, `SPAM_HINT` |
| Auth | `createAuthService`, `AuthService`, `SignInResult`, `SignUpResult`, `createSuiteSession`, `SuiteSession`, `checkEmail`, `getOrg`, `OrgPublic`, `linkAccount` |
| Registration | `getCatalog`, `createFormCheckout`, `getCheckoutStatus`, `getMembership`, `getProfile`, `registrationState`, `RegistrationState`, `formatDay`, `registrationMessage`, `RegistrationCode`, `isAccountExists`; types `Catalog`, `CatalogTier`, `CatalogAddon`, `CatalogOffer`, `Selection`, `RegistrationWindow`, `Membership`, `CheckoutStatus` |
| Forms | `getPublicForm`, `submitForm`, `PublicForm` (with `banner`), `FormBanner`, `FormField`, `FieldValue`, `PersonValue`, `validateValues`, `validateDetails`, `buildSubmissionData`, `checkUploads`, `signUploads`, `uploadFiles`, `getEntryHistory`, `EntryVersion`, `FileCheck`, `SignedUpload`, `UploadItem`, `UploadOutcome`, `UploadProgress` |
| Schedule | `getSchedule`, `getMyAgenda`, `putMyAgenda`, `publicFeedUrl`, `webcalUrl`; types `Schedule`, `ScheduleSession`, `ScheduleRoom`, `ScheduleTrack`, `ScheduleSpeaker`, `ScheduleTheme`, `Filters` |
| Money, names | `formatMoney`, `toMinor`, `fromMinor`, `CurrencyCode`, `institutionOk`, `nameOk` |

Wherever a form is named (`registrationFormId`, `getPublicForm`, `submitForm`, `createFormCheckout`, the `formId` of `ProposalForm`, `useSuiteForm`'s second argument) a UUID or a short name works; UUIDs keep working indefinitely. There is no separate `formShortName` option: a second way to say the same thing would only invite sites to set both. `checkUploads`, `signUploads` and `uploadFiles` take the id (use `PublicForm.id`). `uploadFiles` takes `formId` and no storage client (changed in 0.4: it used to take a Supabase storage); its `onProgress` receives an `UploadProgress`.

Internal: `putFile` and `PutFile` (the sender, replaceable in tests), the auth state machine, cookie handlers and domain resolver, `cookie-domain`, the draft and agenda stores, schedule logic and time helpers, `themeVars`, the zod schemas, the other validation helpers.

## `@conferencesuite/react`

`AuthProvider`, `useAuth`, `AuthApi`, `useOrgConfig`, `OrgConfig`, `useOrgTheme`, `useRegistration`, `useRegistrationActions`, `useRegistrationState`, `RegistrationData`, `RegistrationLoad`, `useSuiteForm` (returns `retryFiles` as well), `FormLoad`, `useEntryHistory`, `HistoryLoad`, `useSchedule`, `ScheduleLoad`, `useAgenda`, `SyncState`.

Internal: `useStableConfig`, `useMediaQuery`.

## `@conferencesuite/ui`

`SuiteAuth`, `OrgTheme`, `AuthButton`, `AccountLink`, `AuthDialog`, `AuthNotice`, `RegistrationForm`, `RegistrationCta`, `RegistrationDate`, `RegistrationBadge`, `CatalogPicker`, `CheckoutMount`, `PaymentStatus`, `ProposalForm`, `EntryHistory`, `SchedulePage`, `ScheduleBadge`, `SessionDialog`.

Internal: the class maps (`ui`, `sch`; theming goes through the daisyUI theme, or `OrgTheme`), `FormBanner` (drawn for you by the form components), `FieldInput`, the schedule views (`GridView`, `AgendaView`, `BookmarkButton`).

## `@conferencesuite/elements`

Custom elements `<cs-auth>`, `<cs-schedule>`, `<cs-registration>` (the whole registration with Stripe checkout; attributes, events and `show()` in the package README), and the classes `CsAuth`, `CsSchedule`, `CsRegistration`, `CsElement`. The CDN files under `dist/cdn/` are part of the package.

## `@conferencesuite/next`

No root entry, on purpose: the proxy must stay out of client bundles, so each piece has its own path. Public: `@conferencesuite/next/proxy` (`createSuiteProxy`, `ProxyOptions`) and `@conferencesuite/next/server` (`createSuiteServerClient`, `getSuiteUser`). Internal: `updateSession`, `isProtected`, `serverCookieDomain`, `resetServerDomainCache`.
