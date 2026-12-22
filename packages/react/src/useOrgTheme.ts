"use client";

import { useEffect } from "react";
import { orgThemeVars, type OrgThemeMode } from "@conferencesuite/core/theme";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { useOrgConfig } from "./useOrgConfig";

/**
 * Paint the SDK's components with the org's chosen colours (set in the suite's organization settings). The colours go on
 * `<html>` as daisyUI variables and are removed when the component using this unmounts. Opt in: a site with its own look
 * simply doesn't call it. `mode` `"full"` also takes the org's page, card and text colours.
 */
export function useOrgTheme(rawConfig: SuiteConfig, mode: OrgThemeMode = "accent"): void {
  const org = useOrgConfig(rawConfig);
  const theme = org.status === "ready" ? org.config.theme : undefined;
  useEffect(() => {
    const vars = orgThemeVars(theme, mode);
    const root = document.documentElement;
    const before = Object.keys(vars).map((k) => [k, root.style.getPropertyValue(k)] as const);
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => {
      for (const [k, v] of before) v ? root.style.setProperty(k, v) : root.style.removeProperty(k);
    };
  }, [theme, mode]);
}
