---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
---

File uploads use the suite's signed-URL flow instead of the Supabase storage bucket: after the answers are saved, `POST /api/form/upload/sign` returns one upload URL per file and the browser `PUT`s the bytes there (with real byte progress), then the files are registered as before. The SDK no longer touches storage directly and holds no limits. `uploadFiles` now takes `formId` and no `storage` (breaking, pre-1.0), `onProgress` receives an `UploadProgress`, and `signUploads` is new. `useSuiteForm` also returns `retryFiles`. `ProposalForm` announces progress, lists each failed file with the suite's reason, and offers "Try these files again".
