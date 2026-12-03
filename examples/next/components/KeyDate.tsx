"use client";

import { formatDay } from "@conferencesuite/core/registration/options";
import { useRegistrationState } from "@conferencesuite/react/useRegistration";
import { suiteConfig } from "../suite.config";

/** A date on the home page that follows the suite's registration window, never a hardcoded one. */
export function KeyDate() {
  const state = useRegistrationState(suiteConfig);
  if (state?.kind === "opens_soon" && state.startDate) return <p>Registration opens {formatDay(state.startDate)}.</p>;
  return null;
}
