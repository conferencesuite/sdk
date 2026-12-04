"use client";

import { useEffect, useState } from "react";
import { SuiteError } from "@conferencesuite/core/errors";
import { peekOrg, resolveOrg } from "@conferencesuite/core/org";
import type { ResolvedConfig, SuiteConfig } from "@conferencesuite/core/types";
import { useStableConfig } from "./useStableConfig";

export type OrgConfig =
  | { status: "loading" }
  | { status: "error"; message: string; code?: string }
  | { status: "ready"; config: ResolvedConfig };

/**
 * The host's config with the org resolved (its id and the Supabase details come from the suite).
 * Every caller shares one request. Pass a number that changes (a retry counter) to ask again after a failure.
 */
export function useOrgConfig(rawConfig: SuiteConfig, attempt = 0): OrgConfig {
  const config = useStableConfig(rawConfig);
  // Already resolved elsewhere on the page (a schedule that loaded, say): ready on the first render, so nothing pops in a tick later
  const [state, setState] = useState<OrgConfig>(() => {
    const known = typeof window === "undefined" ? null : peekOrg(config);
    return known ? { status: "ready", config: known } : { status: "loading" };
  });
  useEffect(() => {
    let alive = true;
    resolveOrg(config).then(
      (c) => alive && setState({ status: "ready", config: c }),
      (e) => {
        const err = e instanceof SuiteError ? e : null;
        if (alive) setState({ status: "error", message: err?.message ?? "Something went wrong. Try again.", code: err?.code });
      },
    );
    return () => {
      alive = false;
    };
  }, [config, attempt]);
  return state;
}
