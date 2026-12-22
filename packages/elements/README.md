# @conferencesuite/elements

Web components for the [Conference Suite](https://github.com/conferencesuite/sdk): `<cs-auth>`, `<cs-schedule>` and
`<cs-registration>`, for plain HTML, WordPress, Vue and anything else that can load a script. Built on Lit; no framework needed.

> Pre-release (`0.x`): minor versions may contain breaking changes. See the
> [support policy](https://github.com/conferencesuite/sdk/blob/main/docs/support-policy.md).

## Use it from a CDN

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@conferencesuite/elements"></script>

<cs-registration org="YOUR-SHORT-NAME" register-href="/register" theme="org"></cs-registration>
<cs-schedule org="YOUR-SHORT-NAME" theme="org"></cs-schedule>
<cs-auth org="YOUR-SHORT-NAME"></cs-auth>
```

Pin a version in production (`@conferencesuite/elements@0.7.0`). One script registers all three. To load just one, use its own file
(`/dist/cdn/cs-schedule.min.js`, `cs-registration.min.js`, `cs-auth.min.js`): `<cs-auth>` carries the sign-in client and is the
largest by far (about 730 KB before compression); the other two are small.

With a bundler: `npm i @conferencesuite/elements`, then `import "@conferencesuite/elements"` (or `.../cs-schedule`).

## Attributes

| Attribute | On | |
|---|---|---|
| `org` | all | Your organization's short name (required) |
| `suite-url` | all | Defaults to `https://www.conferencesuite.net` |
| `theme="org"` | all | Use the colours the organizer chose in the suite's organization settings |
| `register-href` | `<cs-registration>` | Where the button goes when registration is open (your registration page) |
| `label` | `<cs-registration>` | The button's text (default "Register now") |
| `cookie-domain` | `<cs-auth>` | Share the session across subdomains, as in the other packages |

`<cs-auth>` fires `cs-signed-in` and `cs-signed-out` (`event.detail.user`). Registration itself, with Stripe checkout, stays on your
suite or SDK registration page: the element says whether it is open and links to it.

## Theme

The look is five CSS variables, set on the element or any ancestor: `--cs-bg`, `--cs-fg`, `--cs-surface`, `--cs-accent`,
`--cs-accent-fg`. `theme="org"` fills them from the organization's saved theme, which the suite only stores when it meets WCAG AA contrast.
Without either, the elements inherit your page's text colour and use a blue accent (7:1 on white).

```css
cs-schedule { --cs-accent: #800000; --cs-accent-fg: #fff; }
```

Try every element, with a switcher for the org themes, in [Storybook](https://conferencesuite.github.io/sdk/storybook/). The API reference is at [conferencesuite.github.io/sdk](https://conferencesuite.github.io/sdk/).

Licensed under Apache-2.0.
