"use client";

import { Mail } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { checkEmail } from "@conferencesuite/core/auth/api";
import { isAccountExists, registrationMessage } from "@conferencesuite/core/registration/errors";
import { roleLabel } from "@conferencesuite/core/registration/options";
import type { Details, FieldValue, FormField } from "@conferencesuite/core/registration/types";
import { REGISTRATION_ROLES } from "@conferencesuite/core/registration/types";
import {
  buildSubmissionData,
  type Errors,
  isAskable,
  isEmail,
  validateDetails,
  validateValues,
} from "@conferencesuite/core/registration/validation";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { useAuth } from "@conferencesuite/react/AuthProvider";
import { useSuiteForm } from "@conferencesuite/react/useProposalForm";
import { ui } from "./classes";
import { FieldInput } from "./fields";

const EMPTY: Details = {
  fname: "",
  lname: "",
  email: "",
  institution: "",
  role: "",
};

/**
 * A public suite form rendered in place, for people with or without an account:
 * signed in, the entry joins their account (and the suite emails a confirmation);
 * as a guest, an email that has an account is asked to sign in first. File fields
 * aren't rendered here yet: a form that has one falls back to `fallbackUrl`.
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
  if (fields.some((f) => f.type === "dropzone" || f.type === "payment")) {
    return (
      <div role="status" className={ui.statusInfo}>
        <div>
          <p>This form takes file uploads, so it opens on Conference Suite.</p>
          <a href={fallbackUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm mt-2">
            Open the form
          </a>
        </div>
      </div>
    );
  }
  return <Filled config={config} fields={fields} allowMultiple={!!load.form.allow_multiple} form={form} />;
}

function Filled({
  config,
  fields,
  allowMultiple,
  form,
}: {
  config: SuiteConfig;
  fields: FormField[];
  allowMultiple: boolean;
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
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [hasAccount, setHasAccount] = useState(false);
  const [done, setDone] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const uid = useId();

  const profile = form.profile;
  const details = useMemo<Details>(() => {
    const base = { ...EMPTY };
    if (profile) {
      base.fname = profile.fname ?? "";
      base.lname = profile.lname ?? "";
      base.institution = profile.institution ?? "";
      base.role = profile.role ?? "";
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
    const res = await checkEmail(config, details.email.trim());
    const found = res.kind === "registered" || res.kind === "other_org";
    setHasAccount(found);
    return found;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const account = await lookupEmail();
    // Signed in, the suite knows who this is from the token: no details to check or send
    const found = {
      details: signedIn ? {} : validateDetails(details),
      values: validateValues(askable, values),
    };
    if (account) found.details.email = "That email already has an account. Sign in to continue.";
    setErrors(found);
    if ([...Object.values(found.details), ...Object.values(found.values)].length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await form.submit(buildSubmissionData(fields, values), signedIn ? undefined : details);
      setValues({});
      setErrors({ details: {}, values: {} });
      setDone((n) => n + 1);
    } catch (err) {
      if (isAccountExists(err)) {
        setHasAccount(true);
        auth.open("signin");
      }
      setFailure(registrationMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className={ui.section} aria-labelledby={`${uid}-done`}>
        <div className="card-body gap-3">
          <h2 id={`${uid}-done`} ref={doneRef} tabIndex={-1} className="text-2xl outline-none">
            We received your submission
          </h2>
          <p>
            {signedIn
              ? "It is saved to your account, and we emailed you a confirmation."
              : "Thank you. Check your email for a confirmation."}
          </p>
          {allowMultiple && (
            <div>
              <button type="button" className="btn btn-primary" onClick={() => setDone(0)}>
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

  return (
    <form onSubmit={onSubmit} noValidate className={ui.section} aria-labelledby={`${uid}-h`}>
      <div className="card-body gap-5">
        <h2 id={`${uid}-h`} className="text-2xl">
          {signedIn ? "Submitting as" : "Your details"}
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
            <div className={ui.field}>
              <label htmlFor={`${uid}-role`} className={ui.label}>
                Role <span aria-hidden="true">*</span>
              </label>
              <select
                id={`${uid}-role`}
                className={`${ui.select} ${detailErr("role") ? ui.inputInvalid : ""}`}
                value={details.role}
                aria-required="true"
                aria-invalid={!!detailErr("role")}
                aria-describedby={detailErr("role") ? `${uid}-role-error` : undefined}
                onChange={(e) => setDetail("role")(e.target.value)}
              >
                <option value="">Choose your role</option>
                {REGISTRATION_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
              {detailErr("role") && (
                <p id={`${uid}-role-error`} className={ui.fieldError}>
                  {detailErr("role")}
                </p>
              )}
            </div>
          </>
        )}
        {askable.map((f) => (
          <FieldInput
            key={f.id}
            field={f}
            value={values[f.id]}
            error={errors.values[f.id]}
            onChange={(v) => setValues((cur) => ({ ...cur, [f.id]: v }))}
          />
        ))}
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
  const where = [profile?.institution, profile?.role ? roleLabel(profile.role) : ""].filter(Boolean).join(" · ");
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
          This is saved to your account. We emailed a confirmation when it arrives.
        </p>
      </div>
    </div>
  );
}
