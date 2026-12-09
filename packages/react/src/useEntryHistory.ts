"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getEntryHistory, type EntryVersion } from "@conferencesuite/core/forms/history";
import { resolveOrg } from "@conferencesuite/core/org";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { useAuth } from "./AuthProvider";
import { useStableConfig } from "./useStableConfig";

export type HistoryLoad =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | { status: "ready"; versions: EntryVersion[] };

/**
 * The signed-in person's own entry on a form with every earlier version (`formRef` is the form's id or short
 * name). `signed-out` for a guest: only an account has a history. Call `reload` after a save to show the new
 * version.
 */
export function useEntryHistory(rawConfig: SuiteConfig, formRef: string) {
  const config = useStableConfig(rawConfig);
  const auth = useAuth();
  const tokenRef = useRef(auth.accessToken);
  useEffect(() => {
    tokenRef.current = auth.accessToken;
  });
  const [load, setLoad] = useState<HistoryLoad>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const signedIn = !!auth.user;
  const { ready } = auth;

  useEffect(() => {
    if (!ready) return;
    if (!signedIn) {
      setLoad({ status: "signed-out" });
      return;
    }
    let alive = true;
    (async () => {
      try {
        const org = await resolveOrg(config);
        const versions = await getEntryHistory(org, formRef, { token: await tokenRef.current() });
        if (alive) setLoad({ status: "ready", versions });
      } catch (e) {
        if (alive) setLoad({ status: "error", message: e instanceof Error ? e.message : "We could not load your entry." });
      }
    })();
    return () => {
      alive = false;
    };
  }, [config, formRef, ready, signedIn, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { load, reload };
}
