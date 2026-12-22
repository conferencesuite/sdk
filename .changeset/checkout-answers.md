---
"@conferencesuite/core": minor
"@conferencesuite/react": minor
"@conferencesuite/ui": minor
"@conferencesuite/next": minor
---

Registration: the payer's answers travel with the checkout request (`createFormCheckout`'s optional `answers`). The suite holds them with the Stripe session and saves the entry when Stripe reports it complete, so a payer sent to a bank-transfer instructions page who never returns still leaves their entry. An older suite ignores the field and the entry is saved on return, as before.
