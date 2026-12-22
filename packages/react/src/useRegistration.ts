"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type FormAnswer, createFormCheckout, getCatalog, getCheckoutStatus, getRegistrationForm, submitRegistration } from "@conferencesuite/core/registration/api";
import { resolveOrg } from "@conferencesuite/core/org";
import { createDraftStore } from "@conferencesuite/core/registration/draft";
import { registrationMessage } from "@conferencesuite/core/registration/errors";
import { getMembership, getProfile } from "@conferencesuite/core/registration/member";
import { type RegistrationState, registrationState } from "@conferencesuite/core/registration/options";
import type { Catalog, Details, Membership, RegistrationFormSchema, Selection } from "@conferencesuite/core/registration/types";
import type { SuiteConfig } from "@conferencesuite/core/types";
import type { User } from "@supabase/supabase-js";
import { useAuth } from "./AuthProvider";
import { useStableConfig } from "./useStableConfig";

export type RegistrationData = {
  catalog: Catalog;
  state: RegistrationState;
  form: RegistrationFormSchema | null;
};

export type RegistrationLoad =
  | { status: "loading" }
  | { status: "error"; message: string }
  | ({ status: "ready" } & RegistrationData);

/** Registration actions for the current person: Bearer when signed in, guest otherwise. */
export function useRegistrationActions(rawConfig: SuiteConfig) {
  const config = useStableConfig(rawConfig);
  const auth = useAuth();
  // The auth api object changes with every auth state change; keep the actions stable
  const tokenRef = useRef(auth.accessToken);
  useEffect(() => {
    tokenRef.current = auth.accessToken;
  });
  const drafts = useMemo(
    () => createDraftStore(typeof window === "undefined" ? undefined : window.localStorage),
    [],
  );
  return useMemo(
    () => ({
      drafts,
      async checkout(input: { formId: string; fieldId: string; selection: Selection; details: Details; returnUrl: string; answers?: FormAnswer[] }) {
        const token = await tokenRef.current();
        return createFormCheckout(await resolveOrg(config), { ...input, isPublic: true }, { token });
      },
      async submit(input: { formId: string; data: { id: string; title: string; value: unknown }[]; details?: Details }) {
        const token = await tokenRef.current();
        return submitRegistration(await resolveOrg(config), { formId: input.formId, data: input.data, guest: input.details }, { token });
      },
      status: async (sessionId: string) => getCheckoutStatus(await resolveOrg(config), sessionId),
    }),
    [config, drafts],
  );
}

/**
 * Everything the registration screen needs: what is on sale and the window (from the suite),
 * the form's fields, and, once signed in, the person's profile and membership.
 * The form is `formOverride` (an excursions form, say), else the config's registration form; without one
 * there is nothing to render.
 */
export function useRegistration(rawConfig: SuiteConfig, formOverride?: string) {
  const config = useStableConfig(rawConfig);
  const auth = useAuth();
  const { ready } = auth;
  const user: User | null = auth.user;
  const supabaseRef = useRef(auth.supabase);
  useEffect(() => {
    supabaseRef.current = auth.supabase;
  });
  const [load, setLoad] = useState<RegistrationLoad>({ status: "loading" });
  const [member, setMember] = useState<{ userId: string; profile: Partial<Details> | null; membership: Membership | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const formId = formOverride ?? config.registrationFormId;

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoad({ status: "loading" });
      try {
        const resolved = await resolveOrg(config);
        const catalog = await getCatalog(resolved);
        const state = registrationState(catalog);
        // The form is public. It is read even outside the window: an add-ons form stays open then. Elsewhere a
        // form that can't be read only matters when registration is open.
        let form: RegistrationFormSchema | null = null;
        if (formId && state.kind !== "unavailable") {
          try {
            form = await getRegistrationForm(resolved, formId);
          } catch (e) {
            if (state.kind === "open") throw e;
          }
        }
        if (alive) setLoad({ status: "ready", catalog, state, form });
      } catch (e) {
        if (alive) setLoad({ status: "error", message: registrationMessage(e) });
      }
    })();
    return () => {
      alive = false;
    };
  }, [config, formId, attempt]);

  // Members: prefill and "already registered", both read from the suite's database
  const userId = user?.id;
  const userEmail = user?.email ?? "";
  useEffect(() => {
    if (!ready || !userId) return;
    let alive = true;
    const db = supabaseRef.current();
    resolveOrg(config)
      .then(({ orgId }) => Promise.all([getProfile(db, orgId, userId, userEmail), getMembership(db, orgId)]))
      .then(([profile, membership]) => {
        if (alive) setMember({ userId, profile, membership });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready, userId, userEmail, config]);
  // Only this user's data counts (a sign-out or switch hides the previous person's)
  const mine = userId && member?.userId === userId ? member : null;
  const profile = mine?.profile ?? null;
  const membership = mine?.membership ?? null;

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const actions = useRegistrationActions(config);

  /**
   * Ask the suite again with an access code (it reveals the hidden tiers the code unlocks). The catalog
   * is replaced in place, so what the person has typed is not lost; `codeValid` says whether it worked.
   */
  const applyCode = useCallback(
    async (code: string): Promise<Catalog> => {
      const catalog = await getCatalog(await resolveOrg(config), code);
      setLoad((cur) => (cur.status === "ready" ? { ...cur, catalog, state: registrationState(catalog) } : cur));
      return catalog;
    },
    [config],
  );

  /** Re-read the signed-in person's membership (after paying for add-ons, say). */
  const refreshMembership = useCallback(async () => {
    if (!userId) return;
    const { orgId } = await resolveOrg(config);
    const membership = await getMembership(supabaseRef.current(), orgId);
    setMember((cur) => (cur && cur.userId === userId ? { ...cur, membership } : cur));
  }, [userId, config]);

  return { load, retry, applyCode, refreshMembership, auth: { user, ready }, profile, membership, actions };
}

/** Just the state of registration (for buttons and badges elsewhere on the site). */
export function useRegistrationState(rawConfig: SuiteConfig): RegistrationState | null {
  const config = useStableConfig(rawConfig);
  const [state, setState] = useState<RegistrationState | null>(null);
  useEffect(() => {
    let alive = true;
    resolveOrg(config)
      .then((c) => getCatalog(c))
      .then((c) => alive && setState(registrationState(c)))
      .catch(() => alive && setState({ kind: "unavailable" }));
    return () => {
      alive = false;
    };
  }, [config]);
  return state;
}
