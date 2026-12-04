"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getPublicForm, submitForm } from "@conferencesuite/core/forms/api";
import type { PublicForm } from "@conferencesuite/core/forms/types";
import { type FileCheck, type UploadItem, type UploadOutcome, checkUploads, uploadFiles } from "@conferencesuite/core/forms/upload";
import { resolveOrg } from "@conferencesuite/core/org";
import { registrationMessage } from "@conferencesuite/core/registration/errors";
import { getProfile } from "@conferencesuite/core/registration/member";
import type { Details } from "@conferencesuite/core/registration/types";
import type { SuiteConfig } from "@conferencesuite/core/types";
import type { User } from "@supabase/supabase-js";
import { useAuth } from "./AuthProvider";
import { useStableConfig } from "./useStableConfig";

export type FormLoad = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; form: PublicForm };

/**
 * A public suite form rendered natively (proposals, awards, volunteers...): its
 * fields, the signed-in person's profile for prefill, and a submit that sends the
 * Bearer token when signed in (so the entry belongs to their account) or the
 * guest's details when not. The suite decides whether it is accepted.
 */
export function useSuiteForm(rawConfig: SuiteConfig, formId: string) {
  const config = useStableConfig(rawConfig);
  const auth = useAuth();
  const { ready } = auth;
  const user: User | null = auth.user;
  const supabaseRef = useRef(auth.supabase);
  const tokenRef = useRef(auth.accessToken);
  useEffect(() => {
    supabaseRef.current = auth.supabase;
    tokenRef.current = auth.accessToken;
  });
  const [load, setLoad] = useState<FormLoad>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [member, setMember] = useState<{ userId: string; profile: Partial<Details> | null } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoad({ status: "loading" });
      try {
        const form = await getPublicForm(await resolveOrg(config), formId);
        if (alive) setLoad({ status: "ready", form });
      } catch (e) {
        if (alive) setLoad({ status: "error", message: registrationMessage(e) });
      }
    })();
    return () => {
      alive = false;
    };
  }, [config, formId, attempt]);

  const userId = user?.id;
  const userEmail = user?.email ?? "";
  useEffect(() => {
    if (!ready || !userId) return;
    let alive = true;
    resolveOrg(config)
      .then(({ orgId }) => getProfile(supabaseRef.current(), orgId, userId, userEmail))
      .then((profile) => alive && setMember({ userId, profile }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready, userId, userEmail, config]);

  const submit = useCallback(
    async (
      data: { id: string; title: string; value: unknown }[],
      guest?: Details,
      files?: { items: UploadItem[]; onProgress?: (done: number, total: number) => void },
    ): Promise<{ id?: string; updated_at?: string; uploads?: UploadOutcome }> => {
      const token = await tokenRef.current();
      const resolved = await resolveOrg(config);
      const saved = await submitForm(resolved, { formId, data, guest }, { token });
      if (!files?.items.length || !saved.id) return saved;
      // The answers are saved by now: file trouble is reported, never thrown
      const uploads = await uploadFiles(
        resolved,
        { orgId: resolved.orgId, submissionId: saved.id, items: files.items, onProgress: files.onProgress },
        { token, storage: supabaseRef.current().storage },
      );
      return { ...saved, uploads };
    },
    [config, formId],
  );

  /** Ask the suite whether it will take these files (before anything is submitted). */
  const checkFiles = useCallback(
    async (files: { name: string; size: number }[]): Promise<FileCheck[]> => {
      const token = await tokenRef.current();
      return checkUploads(await resolveOrg(config), formId, files, { token });
    },
    [config, formId],
  );

  const mine = userId && member?.userId === userId ? member : null;
  return { load, retry: () => setAttempt((n) => n + 1), auth: { user, ready }, profile: mine?.profile ?? null, submit, checkFiles };
}
