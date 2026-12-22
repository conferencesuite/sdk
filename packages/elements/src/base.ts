import { type CSSResultGroup, LitElement, css, html } from "lit";
import { resolveOrg } from "@conferencesuite/core/org";
import { themeVars } from "@conferencesuite/core/schedule/theme";
import type { ResolvedConfig, SuiteConfig } from "@conferencesuite/core/types";

export const DEFAULT_SUITE_URL = "https://www.conferencesuite.net";

/**
 * What every element shares: the `org` and `suite-url` attributes, the org lookup, and the look. The look is made of
 * `--cs-*` variables (`--cs-bg`, `--cs-fg`, `--cs-surface`, `--cs-accent`, `--cs-accent-fg`) that your page can set on the
 * element or any ancestor; `theme="org"` fills them from the colours the organizer chose in the suite.
 */
export abstract class CsElement extends LitElement {
  static properties = {
    org: { type: String },
    suiteUrl: { type: String, attribute: "suite-url" },
    theme: { type: String },
    cookieDomain: { type: String, attribute: "cookie-domain" },
  };
  declare org: string;
  declare suiteUrl: string;
  declare theme: string;
  declare cookieDomain: string | undefined;

  protected config: ResolvedConfig | null = null;
  protected failure: string | null = null;

  constructor() {
    super();
    this.org = "";
    this.suiteUrl = DEFAULT_SUITE_URL;
    this.theme = "";
  }

  static baseStyles = css`
    :host {
      display: block;
      color: var(--cs-fg, inherit);
      font: inherit;
    }
    :host([hidden]) {
      display: none;
    }
    * {
      box-sizing: border-box;
    }
    .surface {
      background: var(--cs-surface, transparent);
      border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
      border-radius: 0.5rem;
      padding: 1rem;
    }
    .muted {
      color: color-mix(in srgb, currentColor 78%, transparent);
    }
    .btn,
    button.btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      min-height: 2.5rem;
      padding: 0.5rem 1rem;
      border: 0;
      border-radius: 0.375rem;
      font: inherit;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      background: var(--cs-accent, #1d4ed8);
      color: var(--cs-accent-fg, #ffffff);
    }
    .btn:hover {
      opacity: 0.9;
    }
    .btn.ghost {
      background: transparent;
      color: inherit;
      border: 1px solid color-mix(in srgb, currentColor 40%, transparent);
    }
    :focus-visible {
      outline: 2px solid var(--cs-accent, #1d4ed8);
      outline-offset: 2px;
    }
    [role="alert"] {
      color: inherit;
      border-left: 4px solid #b91c1c;
      padding-left: 0.5rem;
    }
  `;

  static styles: CSSResultGroup = CsElement.baseStyles;

  override connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  override updated(changed: Map<string, unknown>) {
    if (changed.has("org") || changed.has("suiteUrl")) void this.load();
  }

  private loadedFor = "";
  private async load() {
    if (!this.org) return;
    const key = `${this.suiteUrl}|${this.org}`;
    if (this.loadedFor === key) return;
    this.loadedFor = key;
    const base: SuiteConfig = { org: this.org, suiteUrl: this.suiteUrl, ...(this.cookieDomain ? { cookieDomain: this.cookieDomain } : {}) };
    try {
      this.config = await resolveOrg(base);
      this.failure = null;
      if (this.theme === "org") {
        for (const [k, v] of Object.entries(themeVars(this.config.theme as never))) this.style.setProperty(k, v);
      }
      await this.ready(this.config);
    } catch (e) {
      this.failure = e instanceof Error ? e.message : "Something went wrong. Try again.";
    }
    this.requestUpdate();
  }

  /** Called once the org is known; fetch what the element shows. */
  protected abstract ready(config: ResolvedConfig): Promise<void>;

  protected renderError(message: string) {
    return html`<p role="alert">${message}</p>`;
  }
}
