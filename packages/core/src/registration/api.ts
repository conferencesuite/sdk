import { SuiteError, toSuiteError } from "../errors";
import type { ResolvedConfig } from "../types";
import { type Selection, selectionBody } from "./catalog";
import type { Catalog, CheckoutStatus, Details } from "./types";

// The two generic form calls live in core/forms; registration keeps its old names
export { getPublicForm as getRegistrationForm, submitForm as submitRegistration } from "../forms/api";

/** One answer, the shape an entry takes (`buildSubmissionData`'s items). */
export type FormAnswer = { id: string; title: string; value: unknown };

type Fetch = typeof fetch;
type Deps = { fetch?: Fetch; token?: string | null };

async function call(url: string, init: RequestInit, deps: Deps): Promise<Response> {
  const headers = new Headers(init.headers);
  // A Bearer token makes the suite treat the caller as the signed-in member
  if (deps.token) headers.set("Authorization", `Bearer ${deps.token}`);
  let res: Response;
  try {
    res = await (deps.fetch ?? fetch)(url, { ...init, headers });
  } catch {
    throw new SuiteError("We could not reach the server.", "network");
  }
  if (!res.ok) throw await toSuiteError(res);
  return res;
}

/**
 * `GET /api/registration/catalog`: the tiers and add-ons on sale now, the window (`windowOpen` is decided by
 * the suite) and what embedded checkout needs. A `code` reveals the hidden tiers it unlocks (`codeValid`).
 */
export async function getCatalog(config: ResolvedConfig, code?: string, deps: Deps = {}): Promise<Catalog> {
  const qs = new URLSearchParams({ org_id: config.orgId });
  if (code?.trim()) qs.set("code", code.trim());
  const res = await call(`${config.suiteUrl}/api/registration/catalog?${qs}`, {}, deps);
  return (await res.json()) as Catalog;
}

/**
 * `POST /api/stripe/form-checkout`: an embedded checkout for the form's payment field, for a tier and/or
 * add-ons. The suite's guards run here and hold the places for the checkout's life, so a closed window,
 * a sold-out tier, a bad code or an already-registered person comes back as a typed error
 * (`registration_closed`, `sold_out`, `invalid_code`, `already_registered`, ...). Bearer when signed in;
 * guests send their email. `answers` are the form's other fields (no files, no payment item): with them the suite
 * still saves the entry for a payer who is sent to a bank-transfer page and never returns.
 */
export async function createFormCheckout(
  config: ResolvedConfig,
  input: { formId: string; fieldId: string; selection: Selection; details: Details; returnUrl: string; isPublic: boolean; answers?: FormAnswer[] },
  deps: Deps = {},
): Promise<{ clientSecret: string }> {
  const { details } = input;
  const res = await call(
    `${config.suiteUrl}/api/stripe/form-checkout`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        org_id: config.orgId,
        form_id: input.formId,
        field_id: input.fieldId,
        ...selectionBody(input.selection),
        is_public: input.isPublic,
        return_url: input.returnUrl,
        email: details.email,
        fname: details.fname,
        lname: details.lname,
        institution: details.institution,
        // Held by the suite with the session, which saves the entry when Stripe reports it complete. Optional: an
        // older suite ignores it and the entry is saved on return, as before
        ...(input.answers ? { answers: input.answers } : {}),
      }),
    },
    deps,
  );
  return (await res.json()) as { clientSecret: string };
}

/** `GET /api/stripe/registration-checkout?session_id`: the status of a checkout, for the return page. */
export async function getCheckoutStatus(
  config: ResolvedConfig,
  sessionId: string,
  deps: Deps = {},
): Promise<CheckoutStatus> {
  const res = await call(
    `${config.suiteUrl}/api/stripe/registration-checkout?org_id=${config.orgId}&session_id=${encodeURIComponent(sessionId)}`,
    {},
    deps,
  );
  return (await res.json()) as CheckoutStatus;
}
