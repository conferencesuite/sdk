---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
---

File fields on public forms. `ProposalForm` now renders a form's `dropzone` fields instead of linking to the suite: the file is checked with the suite when picked (`checkUploads`), stored after the answers are saved and registered (`uploadFiles`), and every limit and message comes from the suite. Signed-out people on a members-only form see "Sign in to attach files". `useSuiteForm` gains `checkFiles`, and `submit` takes the files and reports which were saved. Only a payment field still opens the form on the suite.
