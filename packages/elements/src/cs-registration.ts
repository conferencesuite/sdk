import { css, html, nothing, type TemplateResult } from "lit";
import { SPAM_HINT } from "@conferencesuite/core/email";
import { loadStripe } from "@stripe/stripe-js";
import type { User } from "@supabase/supabase-js";
import { checkEmail } from "@conferencesuite/core/auth/api";
import { formatMoney } from "@conferencesuite/core/money";
import { createFormCheckout, getCatalog, getCheckoutStatus, getRegistrationForm, submitRegistration } from "@conferencesuite/core/registration/api";
import {
  ADDON_CATEGORIES,
  type Catalog,
  type CatalogAddon,
  type Selection,
  addonEligible,
  catalogForField,
  emptySelection,
  hasSelection,
  selectedTierId,
  selectionLines,
} from "@conferencesuite/core/registration/catalog";
import { createDraftStore } from "@conferencesuite/core/registration/draft";
import { isAccountExists, registrationMessage } from "@conferencesuite/core/registration/errors";
import { getMembership, getProfile } from "@conferencesuite/core/registration/member";
import { formatDay, type RegistrationState, registrationState } from "@conferencesuite/core/registration/options";
import type { Details, FieldValue, FormField, Membership, PersonValue, RegistrationFormSchema } from "@conferencesuite/core/registration/types";
import {
  type Errors,
  buildSubmissionData,
  emptyEntry,
  entryBounds,
  isAskable,
  isEmail,
  isRepeatable,
  toEntries,
  toPerson,
  validateDetails,
  validateValues,
} from "@conferencesuite/core/registration/validation";
import type { ResolvedConfig } from "@conferencesuite/core/types";
import { CsElement } from "./base";
import { getElementSession, type ElementSession } from "./session";

const EMPTY: Details = { fname: "", lname: "", email: "", institution: "" };
const money = (minor: number, currency: string) => (minor === 0 ? "Free" : (formatMoney(minor, currency) ?? ""));

type Return =
  | { kind: "checking" }
  | { kind: "saving" }
  | { kind: "unpaid"; expired: boolean }
  | { kind: "done"; email: string | null; saved: boolean; addonsOnly: boolean }
  | { kind: "save_failed"; message: string }
  | { kind: "error"; message: string };

/**
 * `<cs-registration org="MCBIOS" form="registration">`: the whole registration, on your page. Details and the form's
 * questions, the tiers and add-ons the organizers sell (with access codes), then Stripe's embedded checkout; and, when
 * Stripe sends the person back to the same page, the confirmation. Whether registration is open, full or already done is
 * the suite's call: this only shows it.
 *
 * - `form`: the registration form's id or short name (an excursions form works too).
 * - `return-href`: where Stripe sends people back; a page with this element on it. Default: the current page.
 * - `compact` + `register-href`: only the status and a button to your own registration page (what 0.8 did).
 *
 * Someone with an account for this email is asked to sign in: the element calls `show("signin")` on the page's
 * `<cs-auth>`, and fires `cs-sign-in-request` for sites that have their own. Fires `cs-checkout` (the checkout opened)
 * and `cs-registered` (`detail.email`; payment confirmed on return).
 */
export class CsRegistration extends CsElement {
  static override properties = {
    ...CsElement.properties,
    form: { type: String },
    returnHref: { type: String, attribute: "return-href" },
    registerHref: { type: String, attribute: "register-href" },
    compact: { type: Boolean },
    label: { type: String },
    // internal
    flow: { state: true },
  };
  declare form: string;
  declare returnHref: string;
  declare registerHref: string;
  declare compact: boolean;
  declare label: string;
  declare flow: number;

  private catalog: Catalog | null = null;
  private state: RegistrationState | null = null;
  private schema: RegistrationFormSchema | null = null;
  private session: ElementSession | null = null;
  private stopAuth: (() => void) | null = null;
  private user: User | null = null;
  private profile: Partial<Details> | null = null;
  private membership: Membership | null = null;
  private drafts = createDraftStore(typeof window === "undefined" ? undefined : window.localStorage);

  private step: "details" | "payment" = "details";
  private edits: Partial<Details> = {};
  private values: Record<string, FieldValue> = {};
  private errors: { details: Errors; values: Errors } = { details: {}, values: {} };
  private selection: Selection = emptySelection();
  private busy = false;
  private fail: string | null = null;
  private clientSecret: string | null = null;
  private emailHint = false;
  private adding = false;
  private codeOpen = false;
  private codeNote: { ok: boolean; text: string } | null = null;
  private dropped: string | null = null;
  private ret: Return | null = null;
  private checkout: { destroy: () => void } | null = null;
  private mounted = "";
  private draftLoaded = false;

  constructor() {
    super();
    this.form = "";
    this.returnHref = "";
    this.registerHref = "";
    this.compact = false;
    this.label = "Register now";
    this.flow = 0;
  }

  static override styles = [
    CsElement.baseStyles,
    CsElement.formStyles,
    css`
      #checkout { min-height: 12rem; }
    `,
  ];

  // ---------------------------------------------------------------- loading

  protected async ready(config: ResolvedConfig) {
    this.session = getElementSession(config);
    this.stopAuth?.();
    this.stopAuth = this.session.service.onChange((u) => {
      const changed = (u?.id ?? null) !== (this.user?.id ?? null);
      this.user = u;
      if (changed) void this.loadMember(config).then(() => this.requestUpdate());
    });
    this.catalog = await getCatalog(config);
    this.state = registrationState(this.catalog);
    const ref = this.form;
    if (ref && this.state.kind !== "unavailable") {
      try {
        this.schema = await getRegistrationForm(config, ref);
      } catch (e) {
        // A form that cannot be read only matters when registration is open (an add-ons form stays open outside it)
        if (this.state.kind === "open") throw e;
      }
    }
    this.user = await this.session.user();
    await this.loadMember(config);
    const sid = new URLSearchParams(window.location.search).get("session_id");
    if (sid && !this.compact) void this.confirm(config, sid);
  }

  private async loadMember(config: ResolvedConfig) {
    const user = this.user;
    this.profile = null;
    this.membership = null;
    if (!user || !this.session) return;
    try {
      const db = this.session.supabase;
      [this.profile, this.membership] = await Promise.all([getProfile(db, config.orgId, user.id, user.email ?? ""), getMembership(db, config.orgId)]);
    } catch {
      // Prefill and "already registered" are conveniences: the suite checks again at checkout
    }
  }

  override disconnectedCallback() {
    this.stopAuth?.();
    this.checkout?.destroy();
    this.checkout = null;
    super.disconnectedCallback();
  }

  // ----------------------------------------------------------------- return

  /** Stripe sent the person back here: confirm the payment, then save the answers held before checkout. */
  private async confirm(config: ResolvedConfig, sessionId: string) {
    this.ret = { kind: "checking" };
    this.requestUpdate();
    try {
      const token = await this.session?.token();
      let status;
      try {
        status = await getCheckoutStatus(config, sessionId);
      } catch (e) {
        this.ret = { kind: "error", message: registrationMessage(e) };
        return;
      }
      if (status.payment_status !== "paid") {
        this.ret = { kind: "unpaid", expired: status.status === "expired" };
        return;
      }
      const ref = new URLSearchParams(window.location.search).get("form_id") || this.form;
      const form = ref ? await getRegistrationForm(config, ref) : null;
      const addonsOnly = form?.schema?.some((f) => f.type === "payment" && f.sells === "addons") ?? false;
      const draft = form ? this.drafts.load(form.id) : null;
      if (!form || !draft) {
        this.ret = { kind: "done", email: status.customer_email, saved: false, addonsOnly };
        return;
      }
      this.ret = { kind: "saving" };
      this.requestUpdate();
      const fields = form.schema ?? [];
      const pay = fields.find((f) => f.type === "payment");
      await submitRegistration(
        config,
        { formId: form.id, data: buildSubmissionData(fields, draft.values, pay ? { fieldId: pay.id, sessionId } : undefined), guest: draft.details },
        { token },
      );
      this.drafts.clear(form.id);
      this.ret = { kind: "done", email: status.customer_email, saved: true, addonsOnly };
      this.dispatchEvent(new CustomEvent("cs-registered", { detail: { email: status.customer_email }, bubbles: true, composed: true }));
    } catch (e) {
      this.ret = { kind: "save_failed", message: registrationMessage(e) };
    } finally {
      this.requestUpdate();
      void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>("h2")?.focus());
    }
  }

  // ---------------------------------------------------------------- helpers

  private get details(): Details {
    const base: Details = { ...EMPTY };
    if (!this.draftLoaded) {
      this.draftLoaded = true;
      const fid = this.schema?.id;
      const d = fid ? this.drafts.load(fid) : null;
      if (d) {
        this.edits = { ...d.details, ...this.edits };
        this.values = { ...d.values, ...this.values };
        this.selection = d.selection ?? this.selection;
      }
    }
    const p = this.profile;
    if (p) {
      base.fname = p.fname ?? "";
      base.lname = p.lname ?? "";
      base.institution = p.institution ?? "";
      base.email = p.email ?? "";
    }
    return { ...base, ...Object.fromEntries(Object.entries(this.edits).filter(([, v]) => v !== "" && v !== undefined)) } as Details;
  }

  private rerender() {
    this.requestUpdate();
  }

  private signIn() {
    this.dispatchEvent(new CustomEvent("cs-sign-in-request", { bubbles: true, composed: true }));
    const auth = document.querySelector("cs-auth") as (HTMLElement & { show?: (m: "signin" | "signup") => void }) | null;
    auth?.show?.("signin");
  }

  private async lookupEmail(): Promise<boolean> {
    const email = this.details.email;
    if (this.user || !this.config || !isEmail(email)) {
      this.emailHint = false;
      return false;
    }
    const res = await checkEmail(this.config, email.trim());
    this.emailHint = res.kind === "registered" || res.kind === "other_org";
    this.rerender();
    return this.emailHint;
  }

  private focusHeading() {
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>("h2")?.focus());
  }

  private get paymentField() {
    return this.schema?.schema?.find((f) => f.type === "payment") as Extract<FormField, { type: "payment" }> | undefined;
  }
  private get addonsOnly() {
    return this.paymentField?.sells === "addons";
  }
  private get fields(): FormField[] {
    return this.schema?.schema ?? [];
  }
  private get returnUrl() {
    const base = this.returnHref ? new URL(this.returnHref, window.location.href) : new URL(window.location.href);
    base.search = "";
    base.hash = "";
    return `${base.toString()}?form_id=${encodeURIComponent(this.schema?.id ?? "")}&session_id={CHECKOUT_SESSION_ID}`;
  }

  // ---------------------------------------------------------------- actions

  private async next(e: Event) {
    e.preventDefault();
    const hint = this.user ? false : await this.lookupEmail();
    const askable = this.fields.filter(isAskable);
    const found = { details: validateDetails(this.details), values: validateValues(askable, this.values) };
    if (hint) found.details.email = "That email already has an account. Sign in to continue.";
    this.errors = found;
    if (Object.keys(found.details).length + Object.keys(found.values).length > 0) {
      this.rerender();
      void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>("#summary")?.focus());
      return;
    }
    this.fail = null;
    this.step = "payment";
    this.rerender();
    this.focusHeading();
  }

  private async pay(opts: { details: Details; answers: boolean }) {
    const field = this.paymentField;
    const config = this.config;
    if (!field || !config || !this.schema) return;
    if (!hasSelection(this.selection)) {
      this.fail = this.addonsOnly ? "Choose an add-on to continue." : "Choose a registration option to continue.";
      return this.rerender();
    }
    this.busy = true;
    this.fail = null;
    this.rerender();
    try {
      if (opts.answers) this.drafts.save(this.schema.id, { details: opts.details, values: this.values, selection: this.selection });
      const { clientSecret } = await createFormCheckout(
        config,
        {
          formId: this.schema.id,
          fieldId: field.id,
          selection: this.selection,
          details: opts.details,
          returnUrl: this.returnUrl,
          isPublic: true,
          ...(opts.answers ? { answers: buildSubmissionData(this.fields, this.values) } : {}),
        },
        { token: await this.session?.token() },
      );
      this.clientSecret = clientSecret;
      this.dispatchEvent(new CustomEvent("cs-checkout", { bubbles: true, composed: true }));
    } catch (e) {
      if (isAccountExists(e)) {
        this.emailHint = true;
        this.step = "details";
        this.signIn();
      }
      this.fail = registrationMessage(e);
    } finally {
      this.busy = false;
      this.rerender();
      this.focusHeading();
    }
  }

  private async applyCode(input: string) {
    const config = this.config;
    if (!config || !input.trim()) return;
    this.busy = true;
    this.codeNote = null;
    this.rerender();
    try {
      const catalog = await getCatalog(config, input.trim());
      this.catalog = catalog;
      this.state = registrationState(catalog);
      const ok = catalog.codeValid === true;
      this.selection = { ...this.selection, code: ok ? input.trim() : "" };
      this.codeNote = ok ? { ok: true, text: "Code accepted. The options it unlocks are shown." } : { ok: false, text: "That code didn't match. Check it and try again." };
    } catch {
      this.codeNote = { ok: false, text: "We couldn't check that code. Try again." };
    } finally {
      this.busy = false;
      this.rerender();
    }
  }

  private pickTier(catalog: Catalog, offerId: string) {
    const tier = catalog.tiers.find((t) => t.offers.some((o) => o.id === offerId));
    // Add-ons the new tier can't take are dropped, and the person is told
    const keep: Record<string, number> = {};
    const removed: string[] = [];
    for (const addon of catalog.addons) {
      for (const offer of addon.offers) {
        const qty = this.selection.addons[offer.id] ?? 0;
        if (qty <= 0) continue;
        if (addonEligible(addon, tier?.id ?? null)) keep[offer.id] = qty;
        else removed.push(addon.name);
      }
    }
    this.dropped = removed.length ? `${removed.join(", ")} ${removed.length === 1 ? "isn't" : "aren't"} available with that registration and ${removed.length === 1 ? "was" : "were"} removed.` : null;
    this.selection = { ...this.selection, tierOfferId: offerId, addons: keep };
    this.rerender();
  }

  private setQty(offerId: string, raw: number, max: number) {
    const qty = Number.isFinite(raw) ? Math.max(0, Math.min(Math.floor(raw), max)) : 0;
    this.selection = { ...this.selection, addons: { ...this.selection.addons, [offerId]: qty } };
    this.rerender();
  }

  // ----------------------------------------------------------------- render

  override updated(changed: Map<string, unknown>) {
    super.updated(changed);
    // Stripe's embedded checkout mounts into a node it owns; mount once per client secret
    const secret = this.clientSecret;
    const node = this.renderRoot.querySelector<HTMLElement>("#checkout");
    if (secret && node && this.mounted !== secret) {
      this.mounted = secret;
      void this.mountCheckout(secret, node);
    }
  }

  private async mountCheckout(secret: string, node: HTMLElement) {
    const cat = this.catalog;
    try {
      if (!cat?.publishableKey || !cat.stripeAccount) throw new Error("no keys");
      const stripe = await loadStripe(cat.publishableKey, { stripeAccount: cat.stripeAccount });
      if (!stripe) throw new Error("no stripe");
      // Stripe.js 10 renamed initEmbeddedCheckout to createEmbeddedCheckoutPage (same options): use whichever is there
      const s = stripe as unknown as { createEmbeddedCheckoutPage?: Function; initEmbeddedCheckout?: Function };
      const start = s.createEmbeddedCheckoutPage ?? s.initEmbeddedCheckout;
      if (!start) throw new Error("no embedded checkout");
      const embedded = (await start.call(stripe, { clientSecret: secret })) as { mount: (n: HTMLElement) => void; destroy: () => void };
      if (this.mounted !== secret) return embedded.destroy();
      this.checkout?.destroy();
      this.checkout = embedded;
      embedded.mount(node);
    } catch {
      this.fail = "We could not load the payment form. Check your connection and try again.";
      this.clientSecret = null;
      this.mounted = "";
      this.rerender();
    }
  }

  override render() {
    if (this.failure && !this.state) return this.renderError(this.failure);
    if (this.ret) return this.renderReturn(this.ret);
    const s = this.state;
    if (!s) return html`<p class="muted" role="status">Loading registration…</p>`;
    if (this.compact) return this.renderCompact(s);

    const addonsOnly = this.addonsOnly;
    if (!this.form) return this.notice("Registration is not set up yet", html`<p class="muted">Add a <code>form</code> attribute naming the registration form.</p>`);
    if (!addonsOnly && s.kind === "opens_soon") {
      return this.notice(s.startDate ? `Registration opens ${formatDay(s.startDate)}` : "Registration opens soon", html`<p>Check back then. Your answers aren't needed until it opens.</p>`);
    }
    if (!addonsOnly && s.kind === "closed") return this.notice("Registration is closed");
    if (s.kind === "unavailable") return this.notice("Registration isn't available right now", html`<p>Please check back soon.</p>`);
    const m = this.membership;
    if (!addonsOnly && m?.registration_status === "pending") {
      return this.notice(
        "Your payment is on its way",
        html`<p>We have your ${m.tier_name ? `${m.tier_name} ` : ""}registration, waiting for your bank transfer to arrive. Once it does, you're registered; there is nothing more to do here.</p>`,
      );
    }
    if (!addonsOnly && m?.paid_this_cycle) return this.renderRegistered(m);
    if (!this.schema || !this.paymentField) return this.notice("Registration isn't available right now", html`<p>The registration form is being set up. Please check back soon.</p>`);
    return this.step === "payment" ? this.renderPayment() : this.renderDetails();
  }

  private notice(title: string, body: TemplateResult | typeof nothing = nothing) {
    return html`<div class="surface" role="status"><h2 tabindex="-1">${title}</h2>${body}</div>`;
  }

  private renderCompact(s: RegistrationState) {
    switch (s.kind) {
      case "open":
        return html`<div class="surface">
          <p><strong>Registration is open.</strong></p>
          ${this.registerHref ? html`<a class="btn" href=${this.registerHref}>${this.label}</a>` : null}
        </div>`;
      case "opens_soon":
        return html`<div class="surface"><p role="status"><strong>Registration opens${s.startDate ? html` ${formatDay(s.startDate)}` : null}.</strong></p></div>`;
      case "closed":
        return html`<div class="surface"><p role="status"><strong>Registration is closed.</strong></p></div>`;
      default:
        return html`<div class="surface"><p role="status" class="muted">Registration isn't available right now.</p></div>`;
    }
  }

  private renderReturn(r: Return) {
    const home = html`<a class="btn ghost" href=${window.location.pathname}>Back</a>`;
    switch (r.kind) {
      case "checking":
        return html`<p role="status" class="muted">Confirming your payment…</p>`;
      case "saving":
        return html`<p role="status" class="muted">Payment received. Saving your registration…</p>`;
      case "unpaid":
        return html`<div class="surface">
          <h2 tabindex="-1">${r.expired ? "Your checkout expired" : "Your payment isn't complete"}</h2>
          <p>You haven't been charged. You can start again; your details are saved on this device.</p>
          <a class="btn" href=${window.location.pathname}>Back to registration</a>
        </div>`;
      case "done":
        return html`<div class="surface">
          <h2 tabindex="-1">${r.addonsOnly ? "You're all set" : "You're registered"}</h2>
          <p>
            Thank you. Your payment went through${r.email ? html` and Stripe will email a receipt to ${r.email}` : nothing}.
            ${r.saved ? nothing : ` Your ${r.addonsOnly ? "order" : "registration"} is recorded with your payment.`}
          </p>
          ${r.email ? html`<p role="note" class="notice">${SPAM_HINT} Stripe sends its own receipt, so look there for that one too.</p>` : nothing}
          ${home}
        </div>`;
      case "save_failed":
        return html`<div class="surface">
          <h2 tabindex="-1">Payment received, but we couldn't save your answers</h2>
          <p role="alert">${r.message}</p>
          <p>Your payment is safe and your registration is recorded. Try saving your answers again, or contact the organizers.</p>
          <button class="btn" type="button" @click=${() => this.config && void this.confirm(this.config, new URLSearchParams(window.location.search).get("session_id") ?? "")}>Try again</button>
        </div>`;
      default:
        return html`<div class="surface"><h2 tabindex="-1">We couldn't check your payment</h2><p role="alert">${r.message}</p></div>`;
    }
  }

  // Details step ------------------------------------------------------------

  private textField(k: keyof Details, label: string, o: { type?: string; auto: string; readOnly?: boolean }) {
    const d = this.details;
    const err = this.errors.details[k];
    return html`<div class="field">
      <label for=${`f-${k}`}>${label} <span aria-hidden="true">*</span></label>
      <input
        id=${`f-${k}`}
        name=${k}
        type=${o.type ?? "text"}
        autocomplete=${o.auto}
        .value=${d[k]}
        ?readonly=${o.readOnly}
        aria-required="true"
        aria-invalid=${err ? "true" : "false"}
        aria-describedby=${err ? `f-${k}-e` : nothing}
        @input=${(e: Event) => {
          this.edits = { ...this.edits, [k]: (e.target as HTMLInputElement).value };
        }}
        @blur=${k === "email" ? () => void this.lookupEmail() : nothing}
      />
      ${err ? html`<p class="error" id=${`f-${k}-e`}>${err}</p>` : nothing}
    </div>`;
  }

  private renderDetails() {
    const signedIn = !!this.user;
    const problems = [...Object.values(this.errors.details), ...Object.values(this.errors.values)];
    return html`<form class="surface" @submit=${(e: Event) => void this.next(e)} novalidate aria-label="Your details">
      <h2 tabindex="-1">Your details</h2>
      ${problems.length
        ? html`<div id="summary" tabindex="-1" role="alert" class="notice">
            <p><strong>Please fix ${problems.length === 1 ? "this" : "these"} before continuing:</strong></p>
            <ul>${problems.map((m) => html`<li>${m}</li>`)}</ul>
          </div>`
        : nothing}
      ${signedIn ? html`<p class="muted">Signed in as ${this.user?.email}. Your profile is filled in below.</p>` : nothing}
      <div class="grid2">${this.textField("fname", "First name", { auto: "given-name" })}${this.textField("lname", "Last name", { auto: "family-name" })}</div>
      ${this.textField("email", "Email", { type: "email", auto: "email", readOnly: signedIn && !!this.details.email })}
      ${this.emailHint && !signedIn
        ? html`<div role="status" class="notice">
            <p>That email already has an account. Sign in to continue; your details here stay filled in.</p>
            <button class="btn" type="button" @click=${() => this.signIn()}>Sign in</button>
          </div>`
        : nothing}
      ${this.textField("institution", "Institution", { auto: "organization" })}
      ${this.fields.filter(isAskable).map((f) => this.renderField(f))}
      <div><button class="btn" type="submit">Continue to payment</button></div>
    </form>`;
  }

  private setValue(id: string, v: FieldValue) {
    this.values = { ...this.values, [id]: v };
  }

  /** One field; a repeatable field is a list with Add and Remove. */
  private renderField(f: FormField) {
    const err = this.errors.values[f.id];
    const [min, max] = entryBounds(f);
    const entries: Array<string | PersonValue> = toEntries(this.values[f.id]);
    const shown = entries.length ? entries : [emptyEntry(f)];
    const rep = isRepeatable(f);
    return html`<fieldset>
      <legend>${f.title}${f.required ? html` <span aria-hidden="true">*</span>` : nothing}</legend>
      ${f.description ? html`<p class="muted" id=${`d-${f.id}`}>${f.description}</p>` : nothing}
      ${shown.map((entry, i) => html`<div class="stack">
        ${f.type === "person" ? this.personInputs(f, entry, i, shown) : this.valueInput(f, String(typeof entry === "string" ? entry : ""), i, shown, !!err)}
        ${rep && shown.length > Math.max(min, 1) ? html`<div><button class="btn ghost" type="button" @click=${() => { this.setValue(f.id, shown.filter((_, j) => j !== i)); this.rerender(); }}>Remove${f.itemLabel ? ` ${f.itemLabel.toLowerCase()}` : ""}</button></div>` : nothing}
      </div>`)}
      ${rep && shown.length < max ? html`<div><button class="btn ghost" type="button" @click=${() => { this.setValue(f.id, [...shown, emptyEntry(f)]); this.rerender(); }}>Add${f.itemLabel ? ` ${f.itemLabel.toLowerCase()}` : " another"}</button></div>` : nothing}
      ${err ? html`<p class="error" role="alert">${err}</p>` : nothing}
    </fieldset>`;
  }

  private commit(f: FormField, shown: Array<string | PersonValue>, i: number, v: string | PersonValue) {
    const next = shown.slice();
    next[i] = v;
    this.setValue(f.id, isRepeatable(f) ? next : next[0]);
  }

  private valueInput(f: FormField, value: string, i: number, shown: Array<string | PersonValue>, bad: boolean) {
    const id = `v-${f.id}-${i}`;
    const common = { id, "aria-invalid": bad ? "true" : "false" };
    const on = (e: Event) => this.commit(f, shown, i, (e.target as HTMLInputElement).value);
    if (f.type === "textarea") return html`<textarea id=${common.id} rows="4" aria-invalid=${common["aria-invalid"]} aria-label=${f.title} .value=${value} placeholder=${f.placeholder ?? ""} @input=${on}></textarea>`;
    if (f.type === "select")
      return html`<select id=${common.id} aria-invalid=${common["aria-invalid"]} aria-label=${f.title} .value=${value} @change=${on}>
        <option value="">Choose…</option>
        ${f.items.map((it) => html`<option value=${it.key} ?selected=${it.key === value}>${typeof it.label === "string" && it.label ? it.label : it.key}</option>`)}
      </select>`;
    const type = f.type === "text" && f.inputType && f.inputType !== "uuid" ? f.inputType : "text";
    return html`<input id=${common.id} type=${type} aria-invalid=${common["aria-invalid"]} aria-label=${f.title} .value=${value} placeholder=${(f.type === "text" && f.placeholder) || ""} @input=${on} />`;
  }

  private personInputs(f: Extract<FormField, { type: "person" }>, entry: string | PersonValue, i: number, shown: Array<string | PersonValue>) {
    const p = toPerson(entry);
    const set = (k: keyof PersonValue, v: string) => this.commit(f, shown, i, { ...p, [k]: v });
    const input = (k: "fname" | "lname" | "email" | "affiliation" | "title" | "department", label: string, type = "text") => html`<div class="field">
      <label for=${`p-${f.id}-${i}-${k}`}>${label}</label>
      <input id=${`p-${f.id}-${i}-${k}`} type=${type} .value=${String(p[k] ?? "")} @input=${(e: Event) => set(k, (e.target as HTMLInputElement).value)} />
    </div>`;
    return html`<div class="grid2">
      ${input("fname", "First name")}${input("lname", "Last name")}${input("affiliation", "Affiliation")}
      ${f.extras?.email !== false ? input("email", "Email", "email") : nothing}
      ${f.extras?.title ? input("title", "Title") : nothing}${f.extras?.department ? input("department", "Department") : nothing}
      ${(f.customFields ?? []).map(
        (c) => html`<div class="field"><label for=${`p-${f.id}-${i}-${c.id}`}>${c.label}</label>
          <input id=${`p-${f.id}-${i}-${c.id}`} .value=${p.custom?.[c.id] ?? ""} @input=${(e: Event) => this.commit(f, shown, i, { ...p, custom: { ...p.custom, [c.id]: (e.target as HTMLInputElement).value } })} /></div>`,
      )}
    </div>`;
  }

  // Payment step ------------------------------------------------------------

  private renderPayment() {
    const d = this.details;
    const field = this.paymentField!;
    const catalog = catalogForField(this.catalog!, field);
    const heading = this.addonsOnly ? "Choose your add-ons" : "Choose your registration";
    if (this.clientSecret) {
      return html`<section class="surface" aria-label=${heading}>
        <h2 tabindex="-1">${heading}</h2>
        <section aria-label="Secure payment form"><div id="checkout"></div></section>
      </section>`;
    }
    const ready = this.addonsOnly ? hasSelection(this.selection) : !!this.selection.tierOfferId;
    return html`<section class="surface stack" aria-label=${heading}>
      <h2 tabindex="-1">${heading}</h2>
      <p>${this.addonsOnly ? "For" : "Registering"}: ${d.fname} ${d.lname} (${d.email}).</p>
      ${this.renderPicker(catalog, this.addonsOnly, true)}
      ${this.fail ? html`<p role="alert" class="error">${this.fail}</p>` : nothing}
      <div class="row">
        <button class="btn" type="button" ?disabled=${this.busy || !ready} @click=${() => void this.pay({ details: d, answers: true })}>${this.busy ? "One moment…" : "Continue to payment"}</button>
        <button class="btn ghost" type="button" ?disabled=${this.busy} @click=${() => { this.step = "details"; this.rerender(); this.focusHeading(); }}>Back to your details</button>
      </div>
    </section>`;
  }

  /** Tiers, an access code, add-ons and the total: all from the suite's catalog; the suite checks every choice again at checkout. */
  private renderPicker(catalog: Catalog, addonsOnly: boolean, withCode: boolean) {
    const sel = this.selection;
    const tierId = selectedTierId(catalog, sel);
    const { lines, total, currency } = selectionLines(catalog, sel);
    const byCategory = ADDON_CATEGORIES.map((c) => ({ ...c, items: catalog.addons.filter((a) => a.category === c.value) })).filter((c) => c.items.length > 0);
    return html`
      ${!addonsOnly
        ? html`<fieldset>
            <legend>Choose your registration</legend>
            ${catalog.tiers.flatMap((t) =>
              t.offers.map((o) => {
                const gone = (t.remaining !== null && t.remaining <= 0) || (o.remaining !== null && o.remaining <= 0);
                return html`<label class="option">
                  <input type="radio" name="tier" value=${o.id} .checked=${sel.tierOfferId === o.id} ?disabled=${gone} @change=${() => this.pickTier(catalog, o.id)} />
                  <span class="grow">
                    <span class="split"><strong>${o.label ? `${t.name} · ${o.label}` : t.name}</strong><strong>${money(o.amount, o.currency)}</strong></span>
                    ${t.description ? html`<span class="muted">${t.description}</span>` : nothing}
                    ${gone ? html`<span class="muted">Sold out</span>` : t.remaining !== null && t.remaining <= 10 ? html`<span>${t.remaining} left</span>` : nothing}
                  </span>
                </label>`;
              }),
            )}
          </fieldset>`
        : nothing}
      ${!addonsOnly && withCode
        ? html`<div>
            ${!this.codeOpen
              ? html`<button class="linkish" type="button" @click=${() => { this.codeOpen = true; this.rerender(); }}>Have an access code?</button>`
              : html`<div class="field">
                  <label for="code">Access code</label>
                  <div class="row">
                    <input id="code" autocomplete="off" style="max-width:16rem" @keydown=${(e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void this.applyCode((e.target as HTMLInputElement).value); } }} />
                    <button class="btn ghost" type="button" ?disabled=${this.busy} @click=${(e: Event) => void this.applyCode(((e.target as HTMLElement).parentElement?.querySelector("input") as HTMLInputElement).value)}>Apply</button>
                  </div>
                  <p role="status" aria-live="polite" class=${this.codeNote && !this.codeNote.ok ? "error" : ""}>${this.codeNote?.text ?? ""}</p>
                </div>`}
          </div>`
        : nothing}
      ${byCategory.map(
        (c) => html`<fieldset>
          <legend>${c.label}</legend>
          ${c.items.flatMap((a: CatalogAddon) =>
            a.offers.map((o) => {
              const eligible = addonsOnly || addonEligible(a, tierId);
              const needsTier = !addonsOnly && a.requiresRegistration && !tierId;
              const cap = a.remaining === null && o.remaining === null ? a.maxPerPerson : Math.min(a.maxPerPerson, a.remaining ?? Infinity, o.remaining ?? Infinity);
              const disabled = cap <= 0 || !eligible || needsTier;
              return html`<div class="split">
                <div class="grow">
                  <label for=${`q-${o.id}`}>${o.label ? `${a.name} · ${o.label}` : a.name}</label>
                  <div class="muted">${money(o.amount, o.currency)} each${a.maxPerPerson > 1 ? ` · up to ${a.maxPerPerson} per person` : ""}${cap <= 0 ? " · Sold out" : !eligible ? " · Not available with this registration" : needsTier ? " · Choose a registration first" : ""}</div>
                  ${a.description ? html`<div class="muted">${a.description}</div>` : nothing}
                </div>
                <input id=${`q-${o.id}`} class="qty" type="number" inputmode="numeric" min="0" max=${Number.isFinite(cap) ? cap : nothing} aria-label=${`Quantity for ${a.name}`} ?disabled=${disabled} .value=${String(sel.addons[o.id] ?? 0)} @change=${(e: Event) => this.setQty(o.id, Number((e.target as HTMLInputElement).value), Number.isFinite(cap) ? cap : 99)} />
              </div>`;
            }),
          )}
        </fieldset>`,
      )}
      <p role="status" aria-live="polite" class="muted">${this.dropped ?? ""}</p>
      <div class="surface" aria-live="polite">
        <p class="sr">Your selection</p>
        ${lines.length === 0
          ? html`<p class="muted">${addonsOnly ? "Choose an add-on to continue." : "Choose a registration option to continue."}</p>`
          : html`<ul class="plain">${lines.map((l) => html`<li class="split"><span>${l.name}${l.quantity > 1 ? ` × ${l.quantity}` : ""}</span><span>${money(l.amount, l.currency)}</span></li>`)}</ul>
              <p class="split total"><span>Total</span><span>${money(total, currency)}</span></p>`}
      </div>
    `;
  }

  // Registered --------------------------------------------------------------

  /** A registered person: what they have and, if any are on sale, a way to add more add-ons. Their registration isn't touched. */
  private renderRegistered(m: Membership) {
    const cat = this.catalog!;
    const field = this.paymentField;
    const catalog = field ? catalogForField(cat, field) : cat;
    const have = new Map<string, number>();
    for (const a of m.addons) have.set(a.addonId, (have.get(a.addonId) ?? 0) + a.quantity);
    const open = catalog.addons.filter((a) => (have.get(a.id) ?? 0) < a.maxPerPerson && (a.remaining === null || a.remaining > 0));
    const addons = { ...catalog, tiers: [], addons: open };
    return html`<section class="surface stack" aria-label="You're registered">
      <h2 tabindex="-1">You're registered</h2>
      <p>${m.tier_name ? `Your registration: ${m.tier_name}.` : "We have your registration."} There is nothing more to do; see you at the conference.</p>
      ${m.addons.length
        ? html`<div><strong>Your add-ons</strong><ul>${m.addons.map((a) => html`<li>${a.name}${a.quantity > 1 ? ` × ${a.quantity}` : ""}</li>`)}</ul></div>`
        : nothing}
      ${this.clientSecret
        ? html`<section aria-label="Secure payment form"><div id="checkout"></div></section>`
        : open.length > 0
          ? this.adding
            ? html`${this.renderPicker(addons, true, false)}
                ${this.fail ? html`<p role="alert" class="error">${this.fail}</p>` : nothing}
                <div class="row">
                  <button class="btn" type="button" ?disabled=${this.busy || !hasSelection(this.selection)} @click=${() => void this.pay({ details: { ...EMPTY, ...this.profile, email: this.profile?.email ?? this.user?.email ?? "" } as Details, answers: false })}>${this.busy ? "One moment…" : "Continue to payment"}</button>
                  <button class="btn ghost" type="button" ?disabled=${this.busy} @click=${() => { this.adding = false; this.rerender(); }}>Cancel</button>
                </div>`
            : html`<div><button class="btn ghost" type="button" @click=${() => { this.adding = true; this.rerender(); }}>Add to your registration</button></div>`
          : nothing}
    </section>`;
  }
}
customElements.get("cs-registration") ?? customElements.define("cs-registration", CsRegistration);
