---
"@conferencesuite/core": minor
"@conferencesuite/ui": minor
---

`ProposalForm` and `RegistrationForm` show the form's banner (the suite's `banner` on `GET /api/form`) as the first thing in the form card: edge to edge, rounded at the top only, with space only below it, and not selectable or draggable. A form without a banner looks as before. core: `PublicForm.banner` and the `FormBanner` type.
