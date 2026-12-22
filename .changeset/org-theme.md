---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
"@conferencesuite/next": minor
---

Org themes reach the components. The org's colours (chosen in the suite's organization settings) are now part of the resolved config (`theme`), `orgThemeVars` turns them into daisyUI variables, and `<OrgTheme config={...} />` (or `useOrgTheme`) paints every SDK component on the page with them. Opt in: a site with its own look simply leaves it out. `mode="full"` also takes the org's page, card and text colours.
