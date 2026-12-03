---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
---

Add a curated root entry to `core`, `react` and `ui`: `import { ... } from "@conferencesuite/core"` exports the supported API, listed in `docs/public-api.md` and enforced by a test. Deep imports keep working until 1.0 but are now documented as internal.
