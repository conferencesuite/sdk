# Security policy

## Reporting a vulnerability

Please **don't** open a public issue. Report it privately through this repository's
**Security** tab: **Report a vulnerability** (GitHub private vulnerability reporting). Include what you
found, how to reproduce it, and what it could affect.

We aim to acknowledge a report within 3 business days and to tell you what we plan to do within 10.
We'll credit you in the fix unless you prefer not to be named.

## Scope

In scope: the code in this repository and the packages published from it.

The Conference Suite service itself (the hosted API, dashboard and database) is a separate product. If
you find a problem in the service, report it the same way and we will route it.

## Supported versions

Only the latest released version of each package gets security fixes, until a support policy for older
versions is published (see `docs/support-policy.md`).

## What the SDK holds

The SDK never holds server secrets: it uses the public anon key and the signed-in user's token, and
it must never ship a service-role key or a payment secret key.
