import type { SuiteConfig } from "@conferencesuite/core";
import { REGISTRATION_FORM, SUITE } from "./stub";

/** The SDK config a story passes to a component: the toolbar's org theme is the org's name (see stub.ts). */
export const configOf = (globals: Record<string, unknown>): SuiteConfig => ({
  org: String(globals.orgTheme ?? "Default"),
  suiteUrl: SUITE,
  registrationFormId: REGISTRATION_FORM,
});
