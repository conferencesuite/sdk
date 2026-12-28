import { css, html, nothing } from "lit";
import { SPAM_HINT } from "@conferencesuite/core/email";
import type { User } from "@supabase/supabase-js";
import type { AuthService } from "@conferencesuite/core/auth/service";
import { type AuthState, type Mode, initialAuthState, reduce } from "@conferencesuite/core/auth/machine";
import type { ResolvedConfig } from "@conferencesuite/core/types";
import { CsElement } from "./base";
import { getElementSession } from "./session";

/**
 * `<cs-auth org="MCBIOS">`: a sign-in and sign-up button with an accessible dialog (native `<dialog>`: focus is trapped and
 * Escape closes). The steps are the suite's own (`decideEmailCheck`): email first, then a password, or a short profile for a new
 * account or one from another organization. Fires `cs-signed-in` and `cs-signed-out` (`detail.user`) on the element.
 */
export class CsAuth extends CsElement {
  private auth: AuthState = initialAuthState;
  private user: User | null = null;
  private service: AuthService | null = null;
  private stop: (() => void) | null = null;
  private notice = "";

  static override styles = [
    CsElement.baseStyles,
    css`
      :host { display: inline-block; }
      dialog { color: var(--cs-fg, CanvasText); background: var(--cs-surface, Canvas); border: 1px solid color-mix(in srgb, currentColor 30%, transparent); border-radius: 0.75rem; padding: 1.5rem; width: min(26rem, 92vw); }
      dialog::backdrop { background: rgb(0 0 0 / 0.5); }
      h2 { margin: 0 0 1rem; font-size: 1.25rem; }
      label { display: block; font-weight: 600; margin: 0.75rem 0 0.25rem; }
      input { width: 100%; min-height: 2.5rem; padding: 0.5rem 0.75rem; font: inherit; color: inherit; background: transparent; border: 1px solid color-mix(in srgb, currentColor 50%, transparent); border-radius: 0.375rem; }
      .row { display: flex; gap: 0.5rem; margin-top: 1rem; flex-wrap: wrap; }
      .link { background: none; border: 0; padding: 0.25rem 0; color: var(--cs-accent, #1d4ed8); text-decoration: underline; cursor: pointer; font: inherit; }
      .who { display: inline-flex; gap: 0.75rem; align-items: center; }
    `,
  ];

  protected async ready(config: ResolvedConfig) {
    this.stop?.();
    // Shared with the other elements on the page, so signing in here is seen by `<cs-registration>`
    this.service = getElementSession(config).service;
    this.user = await this.service.getUser();
    this.stop = this.service.onChange((u) => {
      const was = this.user;
      this.user = u;
      if (u && !was) this.fire("cs-signed-in", u);
      if (!u && was) this.fire("cs-signed-out", null);
      this.requestUpdate();
    });
  }

  override disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private fire(name: string, user: User | null) {
    this.dispatchEvent(new CustomEvent(name, { detail: { user }, bubbles: true, composed: true }));
  }

  private get dialog() {
    return this.renderRoot.querySelector("dialog");
  }

  private dispatch(e: Parameters<typeof reduce>[1]) {
    this.auth = reduce(this.auth, e);
    this.requestUpdate();
  }

  /** Open the dialog from your own code (`document.querySelector("cs-auth").show("signin")`); `<cs-registration>` does this. */
  show(mode: "signin" | "signup" = "signin") {
    this.open(mode);
  }

  private open(mode: Mode) {
    this.dispatch({ type: "open", mode });
    this.updateComplete.then(() => {
      const d = this.dialog;
      if (d && !d.open) d.showModal();
      this.renderRoot.querySelector<HTMLInputElement>("dialog input")?.focus();
    });
  }

  private close() {
    this.dialog?.close();
    this.dispatch({ type: "close" });
    this.renderRoot.querySelector<HTMLElement>(".opener")?.focus();
  }

  private async submit(e: SubmitEvent) {
    e.preventDefault();
    const svc = this.service;
    if (!svc || this.auth.status.kind === "busy") return;
    const data = new FormData(e.target as HTMLFormElement);
    const v = (k: string) => String(data.get(k) ?? "").trim();
    const { mode, step, linking } = this.auth;
    try {
      if (mode === "reset") {
        this.dispatch({ type: "busy" });
        await svc.resetPassword(v("email"));
        this.notice = `If that email has an account, a reset link is on its way. ${SPAM_HINT}`;
        return this.close();
      }
      if (step === 0) {
        this.dispatch({ type: "emailChecking", email: v("email") });
        return this.dispatch({ type: "emailChecked", check: await svc.checkEmail(v("email")) });
      }
      this.dispatch({ type: "busy" });
      const email = this.auth.email;
      if (mode === "signin") {
        const r = await svc.signIn({ email, password: String(data.get("password") ?? ""), linking });
        this.notice = r.linkError ? `Signed in, but we could not add you to this organization: ${r.linkError}.` : "Signed in.";
      } else {
        const r = await svc.signUp({ email, password: String(data.get("password") ?? ""), fname: v("fname"), lname: v("lname"), institution: v("institution"), linking });
        this.notice = r.kind === "confirmEmail" ? `Check your email to confirm your account. ${SPAM_HINT}` : "Welcome! You are signed in.";
      }
      this.close();
    } catch (err) {
      this.dispatch({ type: "failed", message: err instanceof Error ? err.message : "Something went wrong. Try again." });
    }
  }

  private async signOut() {
    await this.service?.signOut();
    this.notice = "Signed out.";
  }

  override render() {
    if (this.failure) return this.renderError(this.failure);
    if (!this.service) return nothing;
    const a = this.auth;
    const busy = a.status.kind === "busy";
    const title = a.mode === "signup" ? "Create your account" : a.mode === "reset" ? "Reset your password" : "Sign in";
    return html`
      ${this.user
        ? html`<span class="who"><span>${this.user.email}</span><button class="btn ghost opener" type="button" @click=${() => this.signOut()}>Sign out</button></span>`
        : html`<span class="who">
            <button class="btn opener" type="button" @click=${() => this.open("signin")}>Sign in</button>
            <button class="btn ghost" type="button" @click=${() => this.open("signup")}>Sign up</button>
          </span>`}
      <span role="status" class="muted" aria-live="polite">${this.notice}</span>
      <dialog aria-labelledby="cs-auth-title" @close=${() => a.open && this.dispatch({ type: "close" })}>
        <h2 id="cs-auth-title">${title}</h2>
        <form @submit=${(e: SubmitEvent) => this.submit(e)} novalidate>
          ${a.status.kind === "error" ? html`<p role="alert">${a.status.message}</p>` : a.status.kind === "info" ? html`<p role="status">${a.status.message}</p>` : nothing}
          ${a.step === 0 || a.mode === "reset"
            ? html`<label for="cs-email">Email</label><input id="cs-email" name="email" type="email" autocomplete="email" required .value=${a.email} />`
            : html`<p class="muted">${a.email}</p>
                ${a.needsProfile
                  ? html`<label for="cs-fname">First name</label><input id="cs-fname" name="fname" autocomplete="given-name" required />
                      <label for="cs-lname">Last name</label><input id="cs-lname" name="lname" autocomplete="family-name" required />
                      <label for="cs-inst">Institution</label><input id="cs-inst" name="institution" autocomplete="organization" required />`
                  : nothing}
                <label for="cs-pw">Password</label>
                <input id="cs-pw" name="password" type="password" autocomplete=${a.mode === "signup" && !a.linking ? "new-password" : "current-password"} required />`}
          <div class="row">
            <button class="btn" type="submit" ?disabled=${busy}>${busy ? "One moment…" : a.mode === "reset" ? "Send reset link" : a.step === 0 ? "Continue" : title}</button>
            ${a.step === 1 ? html`<button class="btn ghost" type="button" @click=${() => this.dispatch({ type: "back" })}>Back</button>` : nothing}
            <button class="btn ghost" type="button" @click=${() => this.close()}>Cancel</button>
          </div>
          <div class="row">
            ${a.mode !== "signin" ? html`<button class="link" type="button" @click=${() => this.dispatch({ type: "setMode", mode: "signin" })}>I have an account</button>` : html`<button class="link" type="button" @click=${() => this.dispatch({ type: "setMode", mode: "signup" })}>Create an account</button><button class="link" type="button" @click=${() => this.dispatch({ type: "setMode", mode: "reset" })}>Forgot password?</button>`}
          </div>
        </form>
      </dialog>
    `;
  }
}
customElements.get("cs-auth") ?? customElements.define("cs-auth", CsAuth);
