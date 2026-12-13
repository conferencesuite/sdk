---
"@conferencesuite/core": patch
"@conferencesuite/ui": patch
---

Embedded checkout works with `@stripe/stripe-js` 10 (which renamed `initEmbeddedCheckout` to `createEmbeddedCheckoutPage`) and still with 5: the peer range is now `^5 || ^10`, and the checkout uses whichever name the loaded Stripe.js has. `core` moves to `@supabase/supabase-js` 2.120.0.
