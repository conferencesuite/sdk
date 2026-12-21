# Example site (Next.js)

A small conference site on the Conference Suite SDK: copy it to start your own. It is also the app the SDK's
browser tests run against.

| Page | What it shows | File |
|---|---|---|
| `/` | `RegistrationCta`: a button that follows the registration window, and `ScheduleBadge` | `app/page.tsx` |
| `/register` | `RegistrationForm`: tiers, add-ons, access codes and checkout | `app/register/page.tsx` |
| `/proposals` | `ProposalForm`: a suite form drawn natively, with file uploads | `app/proposals/page.tsx` |
| `/proposals/<short name or id>` | The same component, with the form named in the address | `app/proposals/[ref]/page.tsx` |
| `/schedule` | `SchedulePage`: the published program and a personal agenda | `app/schedule/page.tsx` |
| `/history` | `EntryHistory`: the signed-in person's own entry and its earlier versions | `app/history/page.tsx` |
| `/account` | A Server Component that knows who is signed in; guests are sent home | `app/account/page.tsx` |

Sign-in (`SuiteAuth`, in `app/layout.tsx`) covers every page, and `proxy.ts` keeps the session fresh.

## Run it

From the repository root:

```bash
corepack enable
yarn install
yarn build                  # the example imports the built packages
NEXT_PUBLIC_ORG=<your org's short name> yarn workspace @conferencesuite/example-next dev
```

Then open http://localhost:3000. You can also put the variables in `examples/next/.env.local`.

| Variable | Needed | What it is |
|---|---|---|
| `NEXT_PUBLIC_ORG` | yes | The organization's short name (suite: Settings > Short name) |
| `NEXT_PUBLIC_REGISTRATION_FORM_ID` | for `/register` | The suite's registration form, by id or short name |
| `NEXT_PUBLIC_PROPOSAL_FORM_ID` | for `/proposals` | The form to draw, by id or short name |
| `NEXT_PUBLIC_SUITE_URL` | no | The suite's address (default `https://www.conferencesuite.net`) |
| `NEXT_PUBLIC_COOKIE_DOMAIN` | no | Share one sign-in across subdomains |

`suite.config.ts` is the only file that reads them. None is a secret.

**CORS:** the suite answers a browser only from the organization's base URL, so against the hosted suite a site on
`localhost` is refused. Use a test organization whose base URL is where you run it, or a suite running locally in
development mode. More in [Environment setup](../../docs/environment.md).

## Copying it into your own project

- Replace the `workspace:^` versions in `package.json` with released ones (`yarn add`, `npm install` or `pnpm add` with `@conferencesuite/ui @conferencesuite/react @conferencesuite/next @conferencesuite/core`).
- In `app/globals.css`, point `@source` at `node_modules/@conferencesuite/ui/dist` so Tailwind generates the
  components' classes, and change the two themes to your colors.
- Install the peer dependencies listed in [Getting started](../../docs/getting-started.md).
