# Support policy

*In force from 0.4.0. Last reviewed 2026-12-08.*

## Versions

- Packages follow semantic versioning. Until `1.0.0`, a minor version may contain breaking changes,
  listed in the changelog.
- Only the latest minor version of each package gets fixes and security patches.

## SDK and suite API compatibility

The SDK talks to the Conference Suite API described by `openapi/openapi.json`.

- Each SDK release states, in its changelog, the API contract it was released against.
- The suite keeps an endpoint working for **at least 90 days** after a replacement ships, and announces
  the removal in the changelog of the SDK version that stops using it.
- The suite adds fields and codes without a version bump. The SDK ignores fields it doesn't know and
  treats an unknown error `code` as a generic failure with the server's `message`.
- A release is published only after the contract test passes against the current suite.

### Which suite API each release works with

| SDK | Suite API contract | Notes |
|---|---|---|
| `0.1.x` | the suite as of **2026-12-03**: registration is tiers and add-ons (`GET /api/registration/catalog`, checkout by `tier_offer_id`, `addons` and `code`, the guards `sold_out`, `offer_closed`, `invalid_code`, `not_eligible`, `addon_requires_registration`, `addon_limit`), no roles, `my_membership` with `access`, `paid_this_cycle` and `ever_registered`; guest accounts and the email check (`GET /api/auth/[org_id]`, `PUT /api/auth`); public forms; the schedule | Not compatible with a suite from before the tiers contract (it still has roles). |
| `0.2.x` to `0.4.x` | the same contract, plus: the org is named by its short name everywhere (`GET /api/org/[short_name]`, form and return URLs), and form file fields upload through the suite's signed R2 URLs (`0.4.0`; the suite signs, the browser PUTs, nothing talks to Supabase Storage). Needs a suite from **2026-12-05** or later | `0.4.0` does not work against a suite that still stores form files in Supabase Storage. |

Each release adds a row here (or extends the range) when it changes the contract it targets.

## What isn't supported

- Forks, and packages published under another name.
- Using the SDK against anything other than the Conference Suite service.
