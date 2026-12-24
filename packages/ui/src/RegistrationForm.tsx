"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { resolveOrg } from "@conferencesuite/core/org";
import { checkEmail } from "@conferencesuite/core/auth/api";
import { isAccountExists, registrationMessage } from "@conferencesuite/core/registration/errors";
import { catalogForField, emptySelection, hasSelection, type Selection } from "@conferencesuite/core/registration/catalog";
import { formatDay } from "@conferencesuite/core/registration/options";
import type { Details, FieldValue, FormField, Membership } from "@conferencesuite/core/registration/types";
import { type Errors, buildSubmissionData, isAskable, isEmail, validateDetails, validateValues } from "@conferencesuite/core/registration/validation";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { useAuth } from "@conferencesuite/react/AuthProvider";
import { type RegistrationData, useRegistration } from "@conferencesuite/react/useRegistration";
import { ui } from "./classes";
import { FormBanner } from "./FormBanner";
import { CatalogPicker } from "./CatalogPicker";
import { CheckoutMount } from "./CheckoutMount";
import { FieldInput } from "./fields";

const EMPTY: Details = { fname: "", lname: "", email: "", institution: "" };

type EmailHint = "account" | null;

/** Where Stripe sends people back. `form_id` tells the status page which form's answers to save. */
const returnUrl = (path: string, formId: string) =>
  `${window.location.origin}${path}?form_id=${encodeURIComponent(formId)}&session_id={CHECKOUT_SESSION_ID}`;

function Notice({ tone, title, children }: { tone: "info" | "error"; title: string; children?: React.ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={tone === "error" ? ui.statusError : ui.statusInfo}>
      <div>
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-1">{children}</div>}
      </div>
    </div>
  );
}

/**
 * The registration form, rendered natively from the suite's `registration` form:
 * your details and the form's questions, then the registration tier and add-ons the
 * organizers sell, then Stripe's embedded checkout. Whether registration is open, full or already done for you is decided by
 * the suite (database guards); this only shows it.
 *
 * `returnPath` is where Stripe sends people back (a page rendering <PaymentStatus />).
 */
export function RegistrationForm({
  config,
  returnPath = "/register/status",
  formId,
}: {
  config: SuiteConfig;
  returnPath?: string;
  /** Another registration-type form of the org, such as an excursions form. Default: the config's registration form */
  formId?: string;
}) {
  const reg = useRegistration(config, formId);
  const { load } = reg;

  if (!(formId ?? config.registrationFormId)) {
    return <Notice tone="info" title="Registration is not set up yet" />;
  }
  if (load.status === "loading") {
    return (
      <p role="status" aria-live="polite" className="text-center">
        <span className="loading loading-spinner loading-sm mr-2" aria-hidden="true" />
        Loading registration…
      </p>
    );
  }
  if (load.status === "error") {
    return (
      <Notice tone="error" title="We couldn't load registration">
        <p>{load.message}</p>
        <button type="button" className="btn btn-sm mt-2" onClick={reg.retry}>
          Try again
        </button>
      </Notice>
    );
  }

  const { state } = load;
  // A form that only sells add-ons: anyone can use it, registered or not, whatever the registration window says
  const addonsOnly = load.form?.schema?.some((f) => f.type === "payment" && f.sells === "addons") ?? false;
  if (!addonsOnly && state.kind === "opens_soon") {
    return (
      <Notice tone="info" title={state.startDate ? `Registration opens ${formatDay(state.startDate)}` : "Registration opens soon"}>
        <p>Check back then. Your answers aren&apos;t needed until it opens.</p>
      </Notice>
    );
  }
  if (!addonsOnly && state.kind === "closed") return <Notice tone="info" title="Registration is closed" />;
  if (state.kind === "unavailable") {
    return (
      <Notice tone="info" title="Registration isn't available right now">
        <p>Please check back soon.</p>
      </Notice>
    );
  }

  if (!addonsOnly && reg.membership?.registration_status === "pending") {
    return (
      <Notice tone="info" title="Your payment is on its way">
        <p>
          We have your {reg.membership.tier_name ? `${reg.membership.tier_name} ` : ""}registration, waiting for your bank transfer to arrive. Once it does, you&apos;re registered; there is
          nothing more to do here.
        </p>
      </Notice>
    );
  }
  if (!addonsOnly && reg.membership?.paid_this_cycle) {
    return <Registered returnPath={returnPath} membership={reg.membership} data={load} reg={reg} />;
  }
  if (!load.form || !load.form.schema?.some((f) => f.type === "payment")) {
    return (
      <Notice tone="info" title="Registration isn't available right now">
        <p>The registration form is being set up. Please check back soon.</p>
      </Notice>
    );
  }

  return <Flow config={config} returnPath={returnPath} data={load} formId={load.form.id} fields={load.form.schema} reg={reg} />;
}

function Flow({
  config,
  returnPath,
  data,
  formId,
  fields,
  reg,
}: {
  config: SuiteConfig;
  returnPath: string;
  data: Extract<ReturnType<typeof useRegistration>["load"], { status: "ready" }> & RegistrationData;
  formId: string;
  fields: FormField[];
  reg: ReturnType<typeof useRegistration>;
}) {
  const auth = useAuth();
  const signedIn = !!reg.auth.user;
  const paymentField = fields.find((f) => f.type === "payment")!;
  const addonsOnly = paymentField.type === "payment" && paymentField.sells === "addons";
  const askable = useMemo(() => fields.filter(isAskable), [fields]);

  const [step, setStep] = useState<"details" | "payment">("details");
  // A draft is what a person left when they went to Stripe and came back (client only: this mounts after load)
  const [draft] = useState(() => reg.actions.drafts.load(formId));
  const [edits, setEdits] = useState<Partial<Details>>({});
  const [values, setValues] = useState<Record<string, FieldValue>>(() => draft?.values ?? {});
  const [errors, setErrors] = useState<{ details: Errors; values: Errors }>({ details: {}, values: {} });
  const [selection, setSelection] = useState<Selection>(() => draft?.selection ?? emptySelection());
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [emailHint, setEmailHint] = useState<EmailHint>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const uid = useId();

  // What the form shows: the draft, filled in from the member's profile where empty, then whatever they typed
  const profile = reg.profile;
  const details = useMemo<Details>(() => {
    const base = { ...EMPTY, ...draft?.details };
    if (profile) {
      base.fname ||= profile.fname ?? "";
      base.lname ||= profile.lname ?? "";
      base.institution ||= profile.institution ?? "";
      base.email = profile.email || base.email;
    }
    return { ...base, ...edits };
  }, [draft, profile, edits]);

  // Move focus to the new step's heading so keyboard and screen-reader users land on it
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const catalog = paymentField.type === "payment" ? catalogForField(data.catalog, paymentField) : data.catalog;
  const ready = addonsOnly ? hasSelection(selection) : !!selection.tierOfferId;
  const stripeAccount = catalog.stripeAccount;
  const publishableKey = catalog.publishableKey;

  const setDetail = (k: keyof Details) => (v: string) => setEdits((e) => ({ ...e, [k]: v }));

  /** Does this email have an account? Then the suite refuses a guest registration: sign in first. */
  async function lookupEmail(): Promise<EmailHint> {
    if (signedIn || !isEmail(details.email)) {
      setEmailHint(null);
      return null;
    }
    const res = await checkEmail(await resolveOrg(config), details.email.trim());
    const hint: EmailHint = res.kind === "registered" || res.kind === "other_org" ? "account" : null;
    setEmailHint(hint);
    return hint;
  }

  async function next(e: React.FormEvent) {
    e.preventDefault();
    // Not only on blur: pressing Enter in the email field never blurs it
    const hint = signedIn ? null : await lookupEmail();
    const found = { details: validateDetails(details), values: validateValues(askable, values) };
    if (hint === "account") found.details.email = "That email already has an account. Sign in to continue.";
    setErrors(found);
    const messages = [...Object.values(found.details), ...Object.values(found.values)];
    if (messages.length > 0) {
      // Move focus to the summary, which lists what to fix
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setFailure(null);
    setStep("payment");
  }

  async function pay() {
    if (!ready) {
      setFailure(addonsOnly ? "Choose an add-on to continue." : "Choose a registration option to continue.");
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      reg.actions.drafts.save(formId, { details, values, selection });
      const { clientSecret: secret } = await reg.actions.checkout({
        formId,
        fieldId: paymentField.id,
        selection,
        details,
        returnUrl: returnUrl(returnPath, formId),
        // Held with the payment: a bank-transfer payer who never returns still leaves their entry
        answers: buildSubmissionData(fields, values),
      });
      setClientSecret(secret);
    } catch (e) {
      // The email got an account since the details step: sign in, and the form stays filled in
      if (isAccountExists(e)) {
        setEmailHint("account");
        setStep("details");
        auth.open("signin");
      }
      setFailure(registrationMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const problems = [...Object.entries(errors.details), ...Object.entries(errors.values)];
  const detailErr = (k: keyof Details) => errors.details[k];
  const textField = (k: "fname" | "lname" | "email" | "institution", label: string, opts: { type?: string; auto: string; readOnly?: boolean }) => (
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
        onBlur={k === "email" ? lookupEmail : undefined}
      />
      {detailErr(k) && (
        <p id={`${uid}-${k}-error`} className={ui.fieldError}>
          {detailErr(k)}
        </p>
      )}
    </div>
  );

  if (step === "payment") {
    return (
      <section className={ui.section} aria-label={addonsOnly ? "Choose your add-ons" : "Choose your registration"}>
        <div className="card-body gap-4">
          <h2 ref={headingRef} tabIndex={-1} className="text-2xl outline-none">
            {addonsOnly ? "Choose your add-ons" : "Choose your registration"}
          </h2>
          {!clientSecret ? (
            <>
              <p>
                {addonsOnly ? "For" : "Registering"}: {details.fname} {details.lname} ({details.email}).
              </p>
              <CatalogPicker
                catalog={catalog}
                selection={selection}
                onChange={setSelection}
                addonsOnly={addonsOnly}
                onApplyCode={async (code) => (await reg.applyCode(code)).codeValid === true}
              />
              {failure && (
                <p role="alert" className={ui.statusError}>
                  {failure}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={pay}>
                  {busy && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                  Continue to payment
                </button>
                <button type="button" className={ui.secondary} disabled={busy} onClick={() => setStep("details")}>
                  Back to your details
                </button>
              </div>
            </>
          ) : publishableKey && stripeAccount ? (
            <CheckoutMount publishableKey={publishableKey} stripeAccount={stripeAccount} clientSecret={clientSecret} />
          ) : (
            <Notice tone="error" title="Payments are not available right now" />
          )}
        </div>
      </section>
    );
  }

  // The forms and sections here are named with aria-label (the heading's text), not aria-labelledby: see ProposalForm.
  const heading = "Your details";
  return (
    <form onSubmit={next} noValidate className={`${ui.section}`} aria-label={heading}>
      <FormBanner banner={data.form?.banner} />
      <div className="card-body gap-5">
        <h2 id={`${uid}-details-h`} ref={headingRef} tabIndex={-1} className="text-2xl outline-none">
          {heading}
        </h2>

        {problems.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} role="alert" className={ui.statusError}>
            <div>
              <p className="font-semibold">Please fix {problems.length === 1 ? "this" : "these"} before continuing:</p>
              <ul className="list-disc pl-5">
                {problems.map(([k, m]) => (
                  <li key={k}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {signedIn && <p className="text-sm text-base-content/80">Signed in as {reg.auth.user?.email}. Your profile is filled in below.</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          {textField("fname", "First name", { auto: "given-name" })}
          {textField("lname", "Last name", { auto: "family-name" })}
        </div>
        {textField("email", "Email", { type: "email", auto: "email", readOnly: signedIn && !!details.email })}

        {emailHint === "account" && !signedIn && (
          <div role="status" className={ui.statusInfo}>
            <div>
              <p>That email already has an account. Sign in to continue; your details here stay filled in.</p>
              <button type="button" className="btn btn-sm btn-primary mt-2" onClick={() => auth.open("signin")}>
                Sign in
              </button>
            </div>
          </div>
        )}

        {textField("institution", "Institution", { auto: "organization" })}

        {askable.map((f) => (
          <FieldInput key={f.id} field={f} value={values[f.id]} error={errors.values[f.id]} onChange={(v) => setValues((cur) => ({ ...cur, [f.id]: v }))} />
        ))}

        <div>
          <button type="submit" className="btn btn-primary">
            Continue to payment
          </button>
        </div>
      </div>
    </form>
  );
}


/**
 * Someone who is registered: what they have, and (if any are on sale) a way to add more add-ons. The suite
 * takes the order for add-ons alone; their registration is not touched.
 */
function Registered({
  returnPath,
  membership,
  data,
  reg,
}: {
  returnPath: string;
  membership: Membership;
  data: Extract<ReturnType<typeof useRegistration>["load"], { status: "ready" }> & RegistrationData;
  reg: ReturnType<typeof useRegistration>;
}) {
  const uid = useId();
  const formId = data.form?.id;
  const paymentField = data.form?.schema?.find((f) => f.type === "payment");
  const catalog = paymentField?.type === "payment" ? catalogForField(data.catalog, paymentField) : data.catalog;
  // Only add-ons they could still take: not at their limit, not sold out. Bought twice, an add-on is listed twice
  const have = new Map<string, number>();
  for (const a of membership.addons) have.set(a.addonId, (have.get(a.addonId) ?? 0) + a.quantity);
  const open = catalog.addons.filter((a) => (have.get(a.id) ?? 0) < a.maxPerPerson && (a.remaining === null || a.remaining > 0));
  const addonsCatalog = { ...catalog, tiers: [], addons: open };
  const [selection, setSelection] = useState<Selection>(emptySelection());
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  async function pay() {
    if (!formId || !paymentField) return;
    setBusy(true);
    setFailure(null);
    try {
      const details = { fname: reg.profile?.fname ?? "", lname: reg.profile?.lname ?? "", email: reg.profile?.email ?? reg.auth.user?.email ?? "", institution: reg.profile?.institution ?? "" };
      const { clientSecret: secret } = await reg.actions.checkout({
        formId,
        fieldId: paymentField.id,
        selection,
        details,
        returnUrl: returnUrl(returnPath, formId),
      });
      setClientSecret(secret);
    } catch (e) {
      setFailure(registrationMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={ui.section} aria-label="You're registered">
      <div className="card-body gap-4">
        <h2 className="text-2xl">
          You&apos;re registered
        </h2>
        <p>
          {membership.tier_name ? `Your registration: ${membership.tier_name}.` : "We have your registration."} There is nothing more to do; see you at the conference.
        </p>
        {membership.addons.length > 0 && (
          <div>
            <p className={ui.label}>Your add-ons</p>
            <ul className="list-disc pl-5">
              {membership.addons.map((a, i) => (
                <li key={`${a.addonId}-${i}`}>
                  {a.name}
                  {a.quantity > 1 ? ` × ${a.quantity}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
        {open.length > 0 && !clientSecret && (
          <div className="flex flex-col gap-3">
            {!adding ? (
              <button type="button" className="btn btn-outline w-fit" onClick={() => setAdding(true)}>
                Add to your registration
              </button>
            ) : (
              <>
                <CatalogPicker catalog={addonsCatalog} selection={selection} onChange={setSelection} addonsOnly />
                {failure && (
                  <p role="alert" className={ui.statusError}>
                    {failure}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" disabled={busy || !hasSelection(selection)} onClick={pay}>
                    {busy && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                    Continue to payment
                  </button>
                  <button type="button" className={ui.secondary} disabled={busy} onClick={() => setAdding(false)}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        {clientSecret && catalog.publishableKey && catalog.stripeAccount && (
          <CheckoutMount publishableKey={catalog.publishableKey} stripeAccount={catalog.stripeAccount} clientSecret={clientSecret} />
        )}
      </div>
    </section>
  );
}
