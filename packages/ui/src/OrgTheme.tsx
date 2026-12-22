"use client";

import { useOrgTheme } from "@conferencesuite/react/useOrgTheme";
import type { OrgThemeMode } from "@conferencesuite/core/theme";
import type { SuiteConfig } from "@conferencesuite/core/types";

/**
 * Renders nothing: paints every SDK component on the page with the colours the org chose in the suite. Put it once
 * near the top of the app (next to `SuiteProviders`). Without it the components use your own daisyUI theme.
 */
export function OrgTheme({ config, mode = "accent" }: { config: SuiteConfig; mode?: OrgThemeMode }) {
  useOrgTheme(config, mode);
  return null;
}
