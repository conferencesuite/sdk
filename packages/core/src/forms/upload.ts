import { SuiteError } from "../errors";
import type { FormField } from "../registration/types";
import type { ResolvedConfig } from "../types";
import { type Deps, call } from "./api";

/**
 * File fields (`dropzone`) on a public form. The suite owns every rule (who may
 * upload, how large a file may be, how much room the org has left); this module
 * only asks and reports what it answered.
 *
 * Protocol, in order:
 *  1. `POST /api/form/upload/check` with the file names and sizes: which fit.
 *  2. `PATCH /api/form` (the submission): a file field's value is its slot number
 *     (its position among the form's file fields, from 0), or "" when no file.
 *  3. The browser uploads each file to the `submissions` storage bucket at
 *     `<org_id>/<submission_id>/<slot>` with the member's (or the anonymous) session.
 *  4. `PATCH /api/form/upload` registers the stored paths; the suite checks them again
 *     and removes any file that breaks a limit.
 */

/** The bucket the suite keeps submission files in. */
const BUCKET = "submissions";

export type FileCheck = { name: string; ok: boolean; reason?: string; message?: string };

/** The slice of a Supabase client used here (`supabase.storage` satisfies it). */
export type StorageLike = {
  from(bucket: string): {
    upload(
      path: string,
      body: Blob,
      options: { upsert: boolean },
    ): PromiseLike<{ data: { path: string } | null; error: { message: string } | null }>;
  };
};

export type UploadItem = { slot: number; file: Blob & { name?: string } };

export type UploadOutcome = {
  /** Slots the suite accepted */
  saved: number[];
  /** Slots that did not make it, with the reason to show */
  failed: { slot: number; message: string }[];
};

/** A file field's slot: its position among the form's file fields, in schema order. */
export function dropzoneSlots(fields: FormField[]): Map<string, number> {
  return new Map(fields.filter((f) => f.type === "dropzone").map((f, i) => [f.id, i]));
}

/** The `data` items for the form's file fields: the slot when a file was picked, "" otherwise. */
export function fileSubmissionData(fields: FormField[], picked: ReadonlySet<string>): { id: string; title: string; value: string }[] {
  const slots = dropzoneSlots(fields);
  return fields
    .filter((f) => f.type === "dropzone")
    .map((f) => ({ id: f.id, title: f.title, value: picked.has(f.id) ? String(slots.get(f.id)) : "" }));
}

/** Required file fields with nothing attached, keyed by field id. */
export function validateFiles(fields: FormField[], picked: ReadonlySet<string>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) if (f.type === "dropzone" && f.required && !picked.has(f.id)) errors[f.id] = "Attach a file.";
  return errors;
}

/**
 * `POST /api/form/upload/check`: which of these files the suite will take. One result per file, in order.
 * Throws `SuiteError` with code `sign_in_to_upload` (the form takes uploads from members only),
 * `uploads_closed` (the org's plan does not take uploads now), or `network`.
 */
export async function checkUploads(
  config: ResolvedConfig,
  formId: string,
  files: { name: string; size: number }[],
  deps: Deps = {},
): Promise<FileCheck[]> {
  try {
    const res = await call(
      `${config.suiteUrl}/api/form/upload/check`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form_id: formId, files: files.map((f) => ({ name: f.name, size: f.size })) }),
      },
      deps,
    );
    return ((await res.json()) as { results: FileCheck[] }).results;
  } catch (e) {
    if (e instanceof SuiteError && (e.status === 401 || e.status === 403)) {
      throw new SuiteError("Sign in to attach files.", "sign_in_to_upload", e.status);
    }
    if (e instanceof SuiteError && e.status === 402) {
      throw new SuiteError("File uploads are closed for this form right now.", "uploads_closed", 402);
    }
    throw e;
  }
}

/**
 * Store the files of a submission that was just saved, then register them. Never throws for a single
 * file: every slot ends in `saved` or `failed`, so the caller can say exactly what happened (the
 * answers are already saved by then).
 */
export async function uploadFiles(
  config: ResolvedConfig,
  input: { orgId: string; submissionId: string; items: UploadItem[]; onProgress?: (done: number, total: number) => void },
  deps: Deps & { storage: StorageLike },
): Promise<UploadOutcome> {
  const { orgId, submissionId, items, onProgress } = input;
  const failed: UploadOutcome["failed"] = [];
  const stored: { slot: number; path: string }[] = [];
  let done = 0;
  await Promise.all(
    items.map(async ({ slot, file }) => {
      try {
        const { data, error } = await deps.storage.from(BUCKET).upload(`${orgId}/${submissionId}/${slot}`, file, { upsert: true });
        if (error || !data) failed.push({ slot, message: error?.message || "The upload did not finish." });
        else stored.push({ slot, path: data.path });
      } catch {
        failed.push({ slot, message: "We could not reach the file server." });
      }
      onProgress?.(++done, items.length);
    }),
  );
  if (stored.length === 0) return { saved: [], failed };

  try {
    const res = await call(
      `${config.suiteUrl}/api/form/upload`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submission_id: submissionId, updates: stored.map(({ slot, path }) => ({ index: slot, path })) }),
      },
      deps,
    );
    const body = (await res.json().catch(() => ({}))) as { uploads?: (string | null)[]; rejected?: { name: string; message: string }[] };
    // The suite names a turned-away file "File <slot + 1>"
    const reasons = new Map((body.rejected ?? []).map((r) => [Number(/(\d+)\s*$/.exec(r.name)?.[1]) - 1, r.message]));
    const generic = (body.rejected ?? [])[0]?.message ?? "The suite could not keep this file.";
    const saved: number[] = [];
    for (const { slot, path } of stored) {
      if (body.uploads ? body.uploads[slot] === path : !reasons.has(slot)) saved.push(slot);
      else failed.push({ slot, message: reasons.get(slot) ?? generic });
    }
    return { saved, failed };
  } catch (e) {
    const message = e instanceof SuiteError ? e.message : "We could not save your files.";
    return { saved: [], failed: [...failed, ...stored.map(({ slot }) => ({ slot, message }))] };
  }
}
