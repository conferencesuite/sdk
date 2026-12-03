import type { SuiteConfig } from "@conferencesuite/core/types";

/** The only file that reads process.env: everything else takes this object. */
export const suiteConfig: SuiteConfig = {
  orgId: process.env.NEXT_PUBLIC_ORG_ID ?? "",
  suiteUrl: process.env.NEXT_PUBLIC_SUITE_URL || "https://www.conferencesuite.net",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUB_KEY ?? "",
  cookieDomain: process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined,
  registrationFormId: process.env.NEXT_PUBLIC_REGISTRATION_FORM_ID || undefined,
};

export const proposalFormId = process.env.NEXT_PUBLIC_PROPOSAL_FORM_ID ?? "";
