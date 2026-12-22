import { css, html } from "lit";
import { getCatalog } from "@conferencesuite/core/registration/api";
import { formatDay, type RegistrationState, registrationState } from "@conferencesuite/core/registration/options";
import type { ResolvedConfig } from "@conferencesuite/core/types";
import { CsElement } from "./base";

/**
 * `<cs-registration org="MCBIOS" register-href="/register">`: whether registration is open, closed or opening soon (the
 * suite decides; the element only words it) and, when it is open, a button to `register-href`.
 */
export class CsRegistration extends CsElement {
  static override properties = { ...CsElement.properties, registerHref: { type: String, attribute: "register-href" }, label: { type: String } };
  declare registerHref: string;
  declare label: string;
  private state: RegistrationState | null = null;

  constructor() {
    super();
    this.registerHref = "";
    this.label = "Register now";
  }

  static override styles = [CsElement.baseStyles, css`p { margin: 0 0 0.75rem; }`];

  protected async ready(config: ResolvedConfig) {
    this.state = registrationState(await getCatalog(config));
  }

  override render() {
    if (this.failure) return this.renderError(this.failure);
    const s = this.state;
    if (!s) return html`<p class="muted" role="status">Loading registration…</p>`;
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
}
customElements.get("cs-registration") ?? customElements.define("cs-registration", CsRegistration);
