# @conferencesuite/elements

Web components for the [Conference Suite](https://github.com/conferencesuite/sdk): `<cs-auth>`, `<cs-schedule>` and
`<cs-registration>`, for plain HTML, WordPress, Vue and anything else that can load a script. Built on Lit; no framework needed.

> Pre-release (`0.x`): minor versions may contain breaking changes. See the
> [support policy](https://github.com/conferencesuite/sdk/blob/main/docs/support-policy.md).

## Use it from a CDN

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@conferencesuite/elements"></script>

<cs-auth org="YOUR-SHORT-NAME"></cs-auth>
<cs-registration org="YOUR-SHORT-NAME" form="registration" theme="org"></cs-registration>
<cs-schedule org="YOUR-SHORT-NAME" theme="org"></cs-schedule>
```

Each is the whole thing, on your page, with no framework:

- **`<cs-registration>`** takes the registration: your details and the form's questions, the tiers and add-ons the organizers sell (with
  access codes), then Stripe's embedded checkout. When Stripe sends the person back to the same page it confirms the payment; a
  registered person sees what they have and can add more add-ons. Whether registration is open, full or already done is the suite's call.
- **`<cs-schedule>`** is the whole programme: day tabs, search and track/room filters, a session dialog with speakers, "My schedule"
  bookmarks (kept on the device and, signed in through `<cs-auth>`, synced to the account), the viewer's time zone, calendar feeds and a
  clean print layout.
- **`<cs-auth>`** is sign-in, sign-up and password reset in an accessible dialog. The elements on a page share one session, so
  signing in with `<cs-auth>` is seen by the others.

Pin a version in production (`@conferencesuite/elements@0.10.0`). One script registers all three. To load just one, use its own file
(`/dist/cdn/cs-schedule.min.js`, `cs-registration.min.js`, `cs-auth.min.js`): each carries the sign-in client (about 750 KB before
compression), except that Stripe's own script is loaded from Stripe when checkout opens.

With a bundler: `npm i @conferencesuite/elements`, then `import "@conferencesuite/elements"` (or `.../cs-schedule`).

## Attributes

| Attribute | On | |
|---|---|---|
| `org` | all | Your organization's short name (required) |
| `suite-url` | all | Defaults to `https://www.conferencesuite.net` |
| `theme="org"` | all | Use the colours the organizer chose in the suite's organization settings |
| `form` | `<cs-registration>` | The registration form's id or short name (an excursions form works too). Required |
| `return-href` | `<cs-registration>` | The page Stripe sends people back to: a page with this element on it. Default: the current page |
| `compact` | `<cs-registration>` | Only the status, and a button to `register-href` when open (what 0.8 did) |
| `register-href`, `label` | `<cs-registration compact>` | Where the button goes, and its text (default "Register now") |
| `cookie-domain` | `<cs-auth>` | Share the session across subdomains, as in the other packages |

## Events and methods

- `<cs-auth>` fires `cs-signed-in` and `cs-signed-out` (`event.detail.user`), and has `show("signin" | "signup")` to open its dialog from your
  own code.
- `<cs-registration>` fires `cs-checkout` (the payment form opened), `cs-registered` (`event.detail.email`; the payment is confirmed on
  return) and `cs-sign-in-request` (the email has an account; it also calls `show("signin")` on the page's `<cs-auth>`, if any).

Without a `<cs-auth>` on the page, someone whose email already has an account is told to sign in and nothing opens: add one, or listen for
`cs-sign-in-request` and open your own.

## Theme

The look is five CSS variables, set on the element or any ancestor: `--cs-bg`, `--cs-fg`, `--cs-surface`, `--cs-accent`,
`--cs-accent-fg`. `theme="org"` fills them from the organization's saved theme, which the suite only stores when it meets WCAG AA contrast.
Without either, the elements inherit your page's text colour and use a blue accent (7:1 on white).

```css
cs-schedule { --cs-accent: #800000; --cs-accent-fg: #fff; }
```

Try every element, with a switcher for the org themes, in [Storybook](https://conferencesuite.github.io/sdk/storybook/). The API reference is at [conferencesuite.github.io/sdk](https://conferencesuite.github.io/sdk/).

Licensed under Apache-2.0.
