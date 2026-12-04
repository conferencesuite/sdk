"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getPublicForm, submitForm } from "@conferencesuite/core/forms/api";
import type { PublicForm } from "@conferencesuite/core/forms/types";
import {
  type FileCheck,
  type UploadItem,
  type UploadOutcome,
  type UploadProgress,
  checkUploads,
  uploadFiles,
} from "@conferencesuite/core/forms/upload";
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
 *
 * `formRef` is the form's id (UUID) or its short name. The first load resolves it; every
 * later call (submit, file check, upload) uses the id the suite returned, so renaming the
 * form while a page is open breaks nothing.
 *
 * Files are not stored by the SDK's own client: `submit` saves the answers, then asks the
 * suite for signed upload URLs and sends each file there (`uploadFiles` in core).
 */
export function useSuiteForm(rawConfig: SuiteConfig, formRef: string) {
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
  const [resolvedId, setResolvedId] = useState<{ ref: string; id: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [member, setMember] = useState<{ userId: string; profile: Partial<Details> | null } | null>(null);
  // The id for everything after the first load; the reference itself until then
  const formId = resolvedId?.ref === formRef ? resolvedId.id : formRef;

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoad({ status: "loading" });
      try {
        const form = await getPublicForm(await resolveOrg(config), formRef);
        if (!alive) return;
        setResolvedId({ ref: formRef, id: form.id });
        setLoad({ status: "ready", form });
      } catch (e) {
        if (alive) setLoad({ status: "error", message: registrationMessage(e) });
      }
    })();
    return () => {
      alive = false;
    };
  }, [config, formRef, attempt]);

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

  /** Send files for a saved submission (also used to try failed ones again). Never throws for a single file. */
  const sendFiles = useCallback(
    async (submissionId: string, items: UploadItem[], onProgress?: (p: UploadProgress) => void): Promise<UploadOutcome> => {
      const token = await tokenRef.current();
      const resolved = await resolveOrg(config);
      return uploadFiles(resolved, { orgId: resolved.orgId, formId, submissionId, items, onProgress }, { token });
    },
    [config, formId],
  );

  const submit = useCallback(
    async (
      data: { id: string; title: string; value: unknown }[],
      guest?: Details,
      files?: { items: UploadItem[]; onProgress?: (p: UploadProgress) => void },
    ): Promise<{ id?: string; updated_at?: string; uploads?: UploadOutcome }> => {
      const token = await tokenRef.current();
      const resolved = await resolveOrg(config);
      const saved = await submitForm(resolved, { formId, data, guest }, { token });
      if (!files?.items.length || !saved.id) return saved;
      // The answers are saved by now: file trouble is reported, never thrown
      const uploads = await sendFiles(saved.id, files.items, files.onProgress);
      return { ...saved, uploads };
    },
    [config, formId, sendFiles],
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
  return {
    load,
    retry: () => setAttempt((n) => n + 1),
    auth: { user, ready },
    profile: mine?.profile ?? null,
    submit,
    checkFiles,
    /** Try files again after `submit` reported them failed: pass the saved submission's `id` and just those files. */
    retryFiles: sendFiles,
  };
}
