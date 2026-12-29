"use client";

import { SPAM_HINT } from "@conferencesuite/core/email";
import { useEffect, useRef, useState } from "react";
import { resolveOrg } from "@conferencesuite/core/org";
import { registrationMessage } from "@conferencesuite/core/registration/errors";
import type { CheckoutStatus } from "@conferencesuite/core/registration/types";
import { buildSubmissionData } from "@conferencesuite/core/registration/validation";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { useRegistrationActions } from "@conferencesuite/react/useRegistration";
import { useAuth } from "@conferencesuite/react/AuthProvider";
import { useStableConfig } from "@conferencesuite/react/useStableConfig";
import { getRegistrationForm } from "@conferencesuite/core/registration/api";
import { ui } from "./classes";

type View =
  | { kind: "checking" }
  | { kind: "missing" }
  | { kind: "unpaid"; status: CheckoutStatus }
  | { kind: "saving" }
  | { kind: "done"; email: string | null; saved: boolean; addonsOnly?: boolean }
  | { kind: "save_failed"; message: string }
  | { kind: "error"; message: string };

/**
 * The page Stripe returns to (`/register/status?session_id=`). It confirms the
 * payment, then sends the answers saved before checkout so the registration form
 * has its submission. Stripe and the suite's webhook are the record of payment
 * (they apply the member's role even if this page is never opened), so a closed tab
 * loses nothing that matters; this page only completes the form.
 */
export function PaymentStatus({
  config: rawConfig,
  sessionId,
  registerHref = "/register",
  homeHref = "/",
}: {
  config: SuiteConfig;
  sessionId: string | null;
  /** Where the registration form lives on this site */
  registerHref?: string;
  /** Where "Back to home" goes */
  homeHref?: string;
}) {
  const config = useStableConfig(rawConfig);
  const actions = useRegistrationActions(config);
  const auth = useAuth();
  const [run, setView] = useState<View>({ kind: "checking" });
  const view: View = sessionId ? run : { kind: "missing" };
  const [attempt, setAttempt] = useState(0);
  // One run per session id and retry: effects run twice in development, and a run must not be cancelled midway
  const started = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!sessionId) return;
    // Wait for the session to be read so a signed-in member submits with their token
    if (!auth.ready) return;
    const key = `${sessionId}:${attempt}`;
    if (started.current === key) return;
    started.current = key;
    (async () => {
      try {
        let status: CheckoutStatus;
        try {
          status = await actions.status(sessionId);
        } catch (e) {
          return void setView({ kind: "error", message: registrationMessage(e) });
        }
        if (status.payment_status !== "paid") return void setView({ kind: "unpaid", status });

        // The form the checkout came from (an excursions form, say), else the registration form
        const formRef = new URLSearchParams(window.location.search).get("form_id") ?? config.registrationFormId;
        if (!formRef) return void setView({ kind: "done", email: status.customer_email, saved: false });
        // The draft is stored under the form's id (what the form page was given back), and the config may
        // hold a short name: resolve it the same way first, then use the id from here on
        const resolved = await resolveOrg(config);
        const form = await getRegistrationForm(resolved, formRef);
        const formId = form.id;
        const addonsOnly = form.schema?.some((f) => f.type === "payment" && f.sells === "addons") ?? false;
        const draft = actions.drafts.load(formId);
        if (!draft) return void setView({ kind: "done", email: status.customer_email, saved: false, addonsOnly });

        setView({ kind: "saving" });
        const fields = form.schema ?? [];
        const paymentField = fields.find((f) => f.type === "payment");
        await actions.submit({
          formId,
          data: buildSubmissionData(fields, draft.values, paymentField ? { fieldId: paymentField.id, sessionId } : undefined),
          details: draft.details,
        });
        actions.drafts.clear(formId);
        setView({ kind: "done", email: status.customer_email, saved: true, addonsOnly });
      } catch (e) {
        setView({ kind: "save_failed", message: registrationMessage(e) });
      }
    })();
  }, [sessionId, auth.ready, actions, config, attempt]);

  useEffect(() => {
    if (view.kind !== "checking" && view.kind !== "saving") headingRef.current?.focus();
  }, [view.kind]);

  const heading = (text: string) => (
    <h2 ref={headingRef} tabIndex={-1} className="text-2xl outline-none">
      {text}
    </h2>
  );

  return (
    <section className={ui.section} aria-live="polite">
      <div className="card-body gap-3">
        {view.kind === "checking" && (
          <p role="status">
            <span className="loading loading-spinner loading-sm mr-2" aria-hidden="true" />
            Confirming your payment…
          </p>
        )}
        {view.kind === "saving" && (
          <p role="status">
            <span className="loading loading-spinner loading-sm mr-2" aria-hidden="true" />
            Payment received. Saving your registration…
          </p>
        )}
        {view.kind === "missing" && (
          <>
            {heading("No payment to show")}
            <p>This page opens after checkout. If you meant to register, start here.</p>
            <a href={registerHref} className="btn btn-primary self-start">
              Go to registration
            </a>
          </>
        )}
        {view.kind === "unpaid" && (
          <>
            {heading(view.status.status === "expired" ? "Your checkout expired" : "Your payment isn't complete")}
            <p>You haven&apos;t been charged. You can start again; your details are saved on this device.</p>
            <a href={registerHref} className="btn btn-primary self-start">
              Back to registration
            </a>
          </>
        )}
        {view.kind === "done" && (
          <>
            {heading(view.addonsOnly ? "You're all set" : "You're registered")}
            <p>
              Thank you. Your payment went through{view.email ? <> and Stripe will email a receipt to {view.email}</> : null}.
              {!view.saved && ` Your ${view.addonsOnly ? "order" : "registration"} is recorded with your payment.`}
            </p>
            {view.email && (
              <p role="note" className={ui.emailHint}>
                {SPAM_HINT} Stripe sends its own receipt, so look there for that one too.
              </p>
            )}
            <a href={homeHref} className="btn self-start">
              Back to home
            </a>
          </>
        )}
        {view.kind === "save_failed" && (
          <>
            {heading("Payment received, but we couldn't save your answers")}
            <p role="alert">{view.message}</p>
            <p>Your payment is safe and your registration is recorded. Try saving your answers again, or contact the organizers.</p>
            <button type="button" className="btn btn-primary self-start" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </>
        )}
        {view.kind === "error" && (
          <>
            {heading("We couldn't check your payment")}
            <p role="alert">{view.message}</p>
          </>
        )}
      </div>
    </section>
  );
}
