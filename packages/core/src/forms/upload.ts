import { SuiteError } from "../errors";
import type { FormField } from "../registration/types";
import type { ResolvedConfig } from "../types";
import { type Deps, call } from "./api";

/**
 * File fields (`dropzone`) on a public form. The suite owns every rule (who may
 * upload, how large a file may be, how much room the org has left) and the storage
 * behind it; this module only asks and reports what it answered. It holds no limit,
 * no bucket name and no storage client, so the suite can change where files live
 * without a client changing.
 *
 * Protocol, in order:
 *  1. `POST /api/form/upload/check` with the file names and sizes: which fit.
 *  2. `PATCH /api/form` (the submission): a file field's value is its slot number
 *     (its position among the form's file fields, from 0), or "" when no file.
 *  3. `POST /api/form/upload/sign` asks for one short-lived upload URL per file; the browser
 *     `PUT`s the bytes to that URL with exactly the headers returned (no session, no auth header:
 *     the URL carries the signature).
 *  4. `PATCH /api/form/upload` registers the stored files at the `key` the suite signed (`<org_id>/<submission_id>/<slot>`, with `v<n>/` before the slot once the entry has had earlier versions);
 *     the suite checks them again and removes any file that breaks a limit.
 *
 * `formId` below is the form's id (what `getPublicForm` returned), not a short name: the suite's
 * upload endpoints take the id.
 */

export type FileCheck = { name: string; ok: boolean; reason?: string; message?: string };

/** Where and how to send one file: the suite's signed answer for a slot. */
export type UploadTarget = { url: string; method: string; headers: Record<string, string> };

/** How `uploadFiles` sends a file. The default is `putFile` (XMLHttpRequest, so progress is real). */
export type PutFile = (input: UploadTarget & { body: Blob; onProgress?: (loaded: number, total: number) => void }) => Promise<void>;

export type UploadItem = { slot: number; file: Blob & { name?: string } };

/** Progress across all files of one submission. Bytes are the files' own sizes. */
export type UploadProgress = { filesDone: number; filesTotal: number; loaded: number; total: number };

export type UploadOutcome = {
  /** Slots the suite accepted */
  saved: number[];
  /** Slots that did not make it, with the reason to show. Call `uploadFiles` again with just these to retry. */
  failed: { slot: number; message: string; reason?: string }[];
};

/** One slot of the suite's answer to `POST /api/form/upload/sign`. */
export type SignedUpload = {
  slot: number;
  ok: boolean;
  /** Where the suite will keep the file; send it back when registering. Absent from an older suite (then it is `<org>/<submission>/<slot>`). */
  key?: string;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  expires_in?: number;
  reason?: string;
  message?: string;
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

/** The two refusals every upload endpoint can give, as typed errors; anything else passes through. */
function uploadError(e: unknown): unknown {
  if (e instanceof SuiteError && (e.status === 401 || e.status === 403)) {
    return new SuiteError("Sign in to attach files.", "sign_in_to_upload", e.status);
  }
  if (e instanceof SuiteError && e.status === 402) {
    return new SuiteError("File uploads are closed for this form right now.", "uploads_closed", 402);
  }
  return e;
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
    const body = (await res.json()) as { results?: FileCheck[]; files?: FileCheck[] };
    return body.results ?? body.files ?? [];
  } catch (e) {
    throw uploadError(e);
  }
}

/**
 * `POST /api/form/upload/sign`: one signed upload URL per file, for a submission that was just saved. A file the
 * suite will not take comes back `ok: false` with its own reason and words. Throws `SuiteError` with code
 * `sign_in_to_upload`, `uploads_closed`, or `network`.
 */
export async function signUploads(
  config: ResolvedConfig,
  input: { formId: string; submissionId: string; files: { slot: number; name: string; size: number; contentType?: string }[] },
  deps: Deps = {},
): Promise<SignedUpload[]> {
  try {
    const res = await call(
      `${config.suiteUrl}/api/form/upload/sign`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_id: input.formId,
          submission_id: input.submissionId,
          files: input.files.map((f) => ({ slot: f.slot, name: f.name, size: f.size, ...(f.contentType ? { content_type: f.contentType } : {}) })),
        }),
      },
      deps,
    );
    return ((await res.json()) as { uploads?: SignedUpload[] }).uploads ?? [];
  } catch (e) {
    throw uploadError(e);
  }
}

/**
 * The default `PutFile`: XMLHttpRequest, the only browser API with upload progress (`fetch` where there is none).
 * Sends exactly the method and headers the suite signed, and nothing else (no session, no auth header).
 */
export const putFile: PutFile = ({ url, method, headers, body, onProgress }) => {
  if (typeof XMLHttpRequest === "undefined") {
    return fetch(url, { method, headers, body }).then(
      (res) => {
        if (!res.ok) throw new SuiteError("The file server refused the file.", "storage_failed", res.status);
        onProgress?.(body.size, body.size);
      },
      () => {
        throw new SuiteError("We could not reach the file server.", "network");
      },
    );
  }
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded, e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(body.size, body.size);
        resolve();
      } else reject(new SuiteError("The file server refused the file.", "storage_failed", xhr.status));
    };
    xhr.onerror = () => reject(new SuiteError("We could not reach the file server.", "network"));
    xhr.onabort = () => reject(new SuiteError("The upload was cancelled.", "network"));
    xhr.send(body);
  });
};

/**
 * Store the files of a submission that was just saved, then register them. Never throws for a single
 * file: every slot ends in `saved` or `failed`, so the caller can say exactly what happened (the
 * answers are already saved by then). Call it again with only the failed items to try those again.
 */
export async function uploadFiles(
  config: ResolvedConfig,
  input: { orgId: string; formId: string; submissionId: string; items: UploadItem[]; onProgress?: (p: UploadProgress) => void },
  deps: Deps & { put?: PutFile } = {},
): Promise<UploadOutcome> {
  const { orgId, formId, submissionId, items, onProgress } = input;
  const failed: UploadOutcome["failed"] = [];

  let answers: SignedUpload[];
  try {
    answers = await signUploads(
      config,
      {
        formId,
        submissionId,
        files: items.map(({ slot, file }) => ({ slot, name: file.name ?? `File ${slot + 1}`, size: file.size, contentType: file.type || undefined })),
      },
      deps,
    );
  } catch (e) {
    const message = e instanceof SuiteError ? e.message : "We could not prepare your files.";
    return { saved: [], failed: items.map(({ slot }) => ({ slot, message, reason: e instanceof SuiteError ? e.code : undefined })) };
  }

  const put = deps.put ?? putFile;
  const bySlot = new Map(answers.map((a) => [a.slot, a]));
  const sendable: { slot: number; file: Blob; key: string; target: UploadTarget }[] = [];
  for (const { slot, file } of items) {
    const a = bySlot.get(slot);
    if (a?.ok && a.url) sendable.push({ slot, file, key: a.key ?? `${orgId}/${submissionId}/${slot}`, target: { url: a.url, method: a.method ?? "PUT", headers: a.headers ?? {} } });
    else failed.push({ slot, message: a?.message || "The suite did not accept this file.", reason: a?.reason ?? "not_signed" });
  }

  const total = sendable.reduce((n, s) => n + s.file.size, 0);
  const loadedBy = new Map<number, number>();
  let filesDone = 0;
  const report = () => onProgress?.({ filesDone, filesTotal: sendable.length, loaded: [...loadedBy.values()].reduce((a, b) => a + b, 0), total });
  if (sendable.length) report();

  const stored: { slot: number; path: string }[] = [];
  await Promise.all(
    sendable.map(async ({ slot, file, key, target }) => {
      try {
        await put({
          ...target,
          body: file,
          onProgress: (loaded, size) => {
            loadedBy.set(slot, size ? Math.min(file.size, Math.round((loaded / size) * file.size)) : 0);
            report();
          },
        });
        loadedBy.set(slot, file.size);
        stored.push({ slot, path: key });
      } catch (e) {
        const refused = e instanceof SuiteError && e.code === "storage_failed";
        failed.push({
          slot,
          message: refused ? "The file server did not accept this file. Try again." : "We could not reach the file server. Try again.",
          reason: "upload_failed",
        });
      }
      filesDone++;
      report();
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
      else failed.push({ slot, message: reasons.get(slot) ?? generic, reason: "rejected" });
    }
    return { saved, failed };
  } catch (e) {
    const message = e instanceof SuiteError ? e.message : "We could not save your files.";
    return { saved: [], failed: [...failed, ...stored.map(({ slot }) => ({ slot, message, reason: "register_failed" }))] };
  }
}
