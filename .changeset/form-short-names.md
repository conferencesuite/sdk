---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
---

Forms can be named by short name as well as by id: `registrationFormId`, `getPublicForm`, `submitForm`, `ProposalForm`'s `formId` and `useSuiteForm` accept either. The first load resolves the name through the suite and the SDK uses the returned `id` afterwards (file checks, uploads, drafts), so renaming a form cannot break an open page. `PublicForm` gains `short_name`. `PaymentStatus` now resolves the form first, so its saved draft is found whichever way the form is named.
