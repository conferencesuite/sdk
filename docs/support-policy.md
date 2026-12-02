# Support policy

*Draft: to be finalized with the first release.*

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

## What isn't supported

- Forks, and packages published under another name.
- Using the SDK against anything other than the Conference Suite service.
