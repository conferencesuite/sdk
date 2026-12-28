"use client";

import { SPAM_HINT } from "@conferencesuite/core/email";
import { Mail } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { resolveOrg } from "@conferencesuite/core/org";
import { checkEmail } from "@conferencesuite/core/auth/api";
import { isAccountExists, registrationMessage } from "@conferencesuite/core/registration/errors";
import type { Details, FieldValue, FormField } from "@conferencesuite/core/registration/types";
import {
  buildSubmissionData,
  type Errors,
  isAskable,
  isEmail,
  validateDetails,
  validateValues,
} from "@conferencesuite/core/registration/validation";
import type { FormBanner as BannerData } from "@conferencesuite/core/forms/types";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { useAuth } from "@conferencesuite/react/AuthProvider";
import { type UploadProgress, dropzoneSlots, fileSubmissionData, validateFiles } from "@conferencesuite/core/forms/upload";
import { useSuiteForm } from "@conferencesuite/react/useProposalForm";
import { ui } from "./classes";
import { FieldInput } from "./fields";
import { FileField } from "./FileField";
import { FormBanner } from "./FormBanner";

type FailedFile = { slot: number; title: string; message: string; file: File };

/** Said aloud every quarter, not on every byte: a live region that chatters is worse than none. */
const progressText = (p: UploadProgress) =>
  p.filesDone >= p.filesTotal ? "Saving your files…" : `Uploading files: ${p.filesDone} of ${p.filesTotal} done, ${Math.floor((p.loaded / (p.total || 1)) * 4) * 25}%`;
const progressPercent = (p: UploadProgress) => Math.round((p.loaded / (p.total || 1)) * 100);

const EMPTY: Details = {
  fname: "",
  lname: "",
  email: "",
  institution: "",
};

/**
 * A public suite form rendered in place, for people with or without an account:
 * signed in, the entry joins their account (and the suite emails a confirmation);
 * as a guest, an email that has an account is asked to sign in first. File fields
 * are checked with the suite when picked and uploaded after the answers are saved;
 * only a payment field still falls back to `fallbackUrl`.
 */
export function ProposalForm({
  config,
  formId,
  fallbackUrl,
}: {
  config: SuiteConfig;
  formId: string;
  fallbackUrl: string;
}) {
  const form = useSuiteForm(config, formId);
  const { load } = form;
  if (load.status === "loading") {
    return (
      <p role="status" aria-live="polite" className="text-center">
        <span className="loading loading-spinner loading-sm mr-2" aria-hidden="true" />
        Loading the form…
      </p>
    );
  }
  if (load.status === "error") {
    return (
      <div role="alert" className={ui.statusError}>
        <div>
          <p className="font-semibold">We couldn&apos;t load the form</p>
          <p>{load.message}</p>
          <button type="button" className="btn btn-sm mt-2" onClick={form.retry}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  const fields = load.form.schema ?? [];
  if (fields.some((f) => f.type === "payment")) {
    return (
      <div role="status" className={ui.statusInfo}>
        <div>
          <p>This form takes a payment, so it opens on Conference Suite.</p>
          <a href={fallbackUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm mt-2">
            Open the form
          </a>
        </div>
      </div>
    );
  }
  return <Filled config={config} banner={load.form.banner} fields={fields} allowMultiple={!!load.form.allow_multiple} isPublic={!!load.form.meta.public} form={form} />;
}

function Filled({
  config,
  banner,
  fields,
  allowMultiple,
  isPublic,
  form,
}: {
  config: SuiteConfig;
  banner?: BannerData | null;
  fields: FormField[];
  allowMultiple: boolean;
  isPublic: boolean;
  form: ReturnType<typeof useSuiteForm>;
}) {
  const auth = useAuth();
  const signedIn = !!form.auth.user;
  const askable = useMemo(() => fields.filter(isAskable), [fields]);
  const [edits, setEdits] = useState<Partial<Details>>({});
  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const [errors, setErrors] = useState<{ details: Errors; values: Errors }>({
    details: {},
    values: {},
  });
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [progress, setProgress] = useState<string>();
  const [bar, setBar] = useState(0);
  // Files the suite or the file server turned away after the answers were saved, kept so they can be sent again
  const [failedFiles, setFailedFiles] = useState<FailedFile[]>([]);
  const [submissionId, setSubmissionId] = useState<string>();
  const [retrying, setRetrying] = useState(false);
  const [retryNote, setRetryNote] = useState("");
  const retryRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [hasAccount, setHasAccount] = useState(false);
  const [done, setDone] = useState(0);
  const dropzones = useMemo(() => fields.filter((f) => f.type === "dropzone"), [fields]);
  const summaryRef = useRef<HTMLDivElement>(null);
  // Focus the error summary once it is in the page (a timer can fire before React has rendered it)
  const [summaryFocus, setSummaryFocus] = useState(0);
  useEffect(() => {
    if (summaryFocus) summaryRef.current?.focus();
  }, [summaryFocus]);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const uid = useId();

  const profile = form.profile;
  const details = useMemo<Details>(() => {
    const base = { ...EMPTY };
    if (profile) {
      base.fname = profile.fname ?? "";
      base.lname = profile.lname ?? "";
      base.institution = profile.institution ?? "";
      base.email = profile.email ?? "";
    }
    return { ...base, ...edits };
  }, [profile, edits]);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  const setDetail = (k: keyof Details) => (v: string) => setEdits((e) => ({ ...e, [k]: v }));

  /** Does this email have an account? A guest entry would be refused, so ask them to sign in first. */
  async function lookupEmail(): Promise<boolean> {
    if (signedIn || !isEmail(details.email)) {
      setHasAccount(false);
      return false;
    }
    const res = await checkEmail(await resolveOrg(config), details.email.trim());
    const found = res.kind === "registered" || res.kind === "other_org";
    setHasAccount(found);
    return found;
  }

  const picked = () => new Set(Object.keys(files).filter((k) => files[k]));

  function reportProgress(p: UploadProgress) {
    setProgress(progressText(p));
    setBar(progressPercent(p));
  }

  async function retryFiles() {
    if (!submissionId) return;
    const titles = new Map(failedFiles.map((f) => [f.slot, f.title]));
    setRetrying(true);
    setRetryNote("");
    try {
      const outcome = await form.retryFiles(submissionId, failedFiles.map(({ slot, file }) => ({ slot, file })), reportProgress);
      const byslot = new Map(failedFiles.map((f) => [f.slot, f.file]));
      const still = outcome.failed.flatMap((f) => {
        const file = byslot.get(f.slot);
        return file ? [{ slot: f.slot, title: titles.get(f.slot) ?? "A file", message: f.message, file }] : [];
      });
      setFailedFiles(still);
      setRetryNote(still.length === 0 ? "Your files are attached." : "");
      requestAnimationFrame(() => (still.length === 0 ? doneRef.current : retryRef.current)?.focus());
    } finally {
      setProgress(undefined);
      setRetrying(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const account = await lookupEmail();
    // Signed in, the suite knows who this is from the token: no details to check or send
    const found = {
      details: signedIn ? {} : validateDetails(details),
      values: { ...validateValues(askable, values), ...validateFiles(fields, picked()) },
    };
    if (account) found.details.email = "That email already has an account. Sign in to continue.";
    setErrors(found);
    if ([...Object.values(found.details), ...Object.values(found.values)].length > 0) {
      setSummaryFocus((n) => n + 1);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const slots = dropzoneSlots(fields);
      const items = Object.entries(files).flatMap(([id, file]) => (file ? [{ slot: slots.get(id)!, file }] : []));
      const titleOf = (slot: number) => dropzones.find((f) => slots.get(f.id) === slot)?.title ?? "A file";
      const result = await form.submit(
        [...buildSubmissionData(fields, values), ...fileSubmissionData(fields, picked())],
        signedIn ? undefined : details,
        items.length ? { items, onProgress: reportProgress } : undefined,
      );
      const byslot = new Map(items.map((i) => [i.slot, i.file]));
      setFailedFiles(
        (result.uploads?.failed ?? []).flatMap((f) => {
          const file = byslot.get(f.slot);
          return file ? [{ slot: f.slot, title: titleOf(f.slot), message: f.message, file }] : [];
        }),
      );
      setSubmissionId(result.id);
      setRetryNote("");
      setValues({});
      setFiles({});
      setErrors({ details: {}, values: {} });
      setDone((n) => n + 1);
    } catch (err) {
      if (isAccountExists(err)) {
        setHasAccount(true);
        auth.open("signin");
      }
      setFailure(registrationMessage(err));
    } finally {
      setProgress(undefined);
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className={ui.section} aria-label="We received your submission">
        <div className="card-body gap-3">
          <h2 ref={doneRef} tabIndex={-1} className="text-2xl outline-none">
            We received your submission
          </h2>
          {failedFiles.length > 0 && (
            <div role="alert" className={ui.statusError}>
              <div>
                <p className="font-semibold">Your answers are saved, but some files could not be attached:</p>
                <ul className="list-disc pl-5">
                  {failedFiles.map((f) => (
                    <li key={f.slot}>
                      {f.title}: {f.message}
                    </li>
                  ))}
                </ul>
                <button ref={retryRef} type="button" className="btn btn-sm btn-primary mt-2" onClick={retryFiles} disabled={retrying}>
                  {retrying && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                  Try these files again
                </button>
              </div>
            </div>
          )}
          <p role="status" aria-live="polite" className="text-sm">
            {retrying ? (progress ?? "Sending your files…") : retryNote}
          </p>
          <p>
            {signedIn
              ? "It is saved to your account, and we emailed you a confirmation."
              : "Thank you. Check your email for a confirmation."}
          </p>
          <p role="note" className={ui.emailHint}>
            {SPAM_HINT}
          </p>
          {allowMultiple && (
            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setFailedFiles([]);
                  setDone(0);
                }}
              >
                Submit another
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  const problems = [...Object.entries(errors.details), ...Object.entries(errors.values)];
  const detailErr = (k: keyof Details) => errors.details[k];
  const text = (
    k: "fname" | "lname" | "email" | "institution",
    label: string,
    opts: { type?: string; auto: string; readOnly?: boolean },
  ) => (
    <div className={ui.field}>
      <label htmlFor={`${uid}-${k}`} className={ui.label}>
        {label} <span aria-hidden="true">*</span>
      </label>
      <input
        id={`${uid}-${k}`}
        name={k}
        type={opts.type ?? "text"}
        className={`${ui.input} ${detailErr(k) ? ui.inputInvalid : ""}`}
        autoComplete={opts.auto}
        value={details[k]}
        readOnly={opts.readOnly}
        aria-readonly={opts.readOnly || undefined}
        aria-required="true"
        aria-invalid={!!detailErr(k)}
        aria-describedby={detailErr(k) ? `${uid}-${k}-error` : undefined}
        onChange={(e) => setDetail(k)(e.target.value)}
        onBlur={k === "email" ? () => void lookupEmail() : undefined}
      />
      {detailErr(k) && (
        <p id={`${uid}-${k}-error`} className={ui.fieldError}>
          {detailErr(k)}
        </p>
      )}
    </div>
  );

  // The form is named with aria-label, the same text as its heading: Firefox's content process crashes when a
  // form named by aria-labelledby is inspected by axe and then interacted with (reproduced in CI).
  const heading = signedIn ? "Submitting as" : "Your details";
  return (
    <form onSubmit={onSubmit} noValidate className={ui.section} aria-label={heading}>
      <FormBanner banner={banner} />
      <div className="card-body gap-5">
        <h2 id={`${uid}-h`} className="text-2xl">
          {heading}
        </h2>
        {problems.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} role="alert" className={ui.statusError}>
            <div>
              <p className="font-semibold">Please fix {problems.length === 1 ? "this" : "these"} before sending:</p>
              <ul className="list-disc pl-5">
                {problems.map(([k, m]) => (
                  <li key={k}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {signedIn ? (
          <SignedInCard email={form.auth.user?.email ?? ""} profile={form.profile} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {text("fname", "First name", { auto: "given-name" })}
              {text("lname", "Last name", { auto: "family-name" })}
            </div>
            {text("email", "Email", {
              type: "email",
              auto: "email",
              readOnly: signedIn && !!details.email,
            })}
            {hasAccount && !signedIn && (
              <div role="status" className={ui.statusInfo}>
                <div>
                  <p>That email already has an account. Sign in to submit; what you typed here stays.</p>
                  <button type="button" className="btn btn-sm btn-primary mt-2" onClick={() => auth.open("signin")}>
                    Sign in
                  </button>
                </div>
              </div>
            )}
            {text("institution", "Institution", { auto: "organization" })}
          </>
        )}
        {fields
          .filter((f) => isAskable(f) || f.type === "dropzone")
          .map((f) =>
            f.type === "dropzone" ? (
              <FileField
                key={f.id}
                title={f.title}
                description={f.description}
                helperText={f.helperText}
                required={f.required}
                error={errors.values[f.id]}
                file={files[f.id] ?? null}
                canAttach={signedIn || isPublic}
                onSignIn={() => auth.open("signin")}
                check={async (file) => (await form.checkFiles([{ name: file.name, size: file.size }]))[0] ?? { name: file.name, ok: true }}
                onChange={(file) => setFiles((cur) => ({ ...cur, [f.id]: file }))}
                progress={busy ? progress : undefined}
              />
            ) : (
              <FieldInput key={f.id} field={f} value={values[f.id]} error={errors.values[f.id]} onChange={(v) => setValues((cur) => ({ ...cur, [f.id]: v }))} />
            ),
          )}
        {busy && progress && <progress className={ui.progress} value={bar} max={100} aria-hidden="true" />}
        {failure && (
          <p role="alert" className={ui.statusError}>
            {failure}
          </p>
        )}
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
            Submit
          </button>
        </div>
      </div>
    </form>
  );
}

/**
 * Who a signed-in person is submitting as: read only and compact, because the suite takes the
 * identity from their session, not from anything typed here. Edit your profile on the suite.
 */
function SignedInCard({ email, profile }: { email: string; profile: Partial<Details> | null }) {
  const name = [profile?.fname, profile?.lname].filter(Boolean).join(" ");
  const initials = (name ? name.split(" ").map((w) => w[0]) : [email[0] ?? "?"]).join("").slice(0, 2).toUpperCase();
  const where = profile?.institution ?? "";
  return (
    <div className={ui.personCard} data-testid="signed-in-card">
      <span className={ui.personAvatar} aria-hidden="true">
        {initials}
      </span>
      <div className="min-w-0">
        {name && <p className="font-semibold">{name}</p>}
        {where && <p className="text-sm text-base-content/80">{where}</p>}
        <p className="flex items-center gap-1.5 text-sm">
          <Mail className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{email}</span>
        </p>
        <p className="mt-1 text-xs text-base-content/70">
          This is saved to your account. We emailed a confirmation when it arrives. {SPAM_HINT}
        </p>
      </div>
    </div>
  );
}
