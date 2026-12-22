/**
 * What a host app gives the SDK. Built once, in the app's own config file. Nothing here is secret and
 * nothing in it identifies the org by its database id: the SDK asks the suite who `org` is.
 */
export type SuiteConfig = {
  /** The org's short name in the Conference Suite (Settings > Short name). Case-insensitive; an old name still works. */
  org: string;
  /** Suite origin, canonical host (browsers won't follow redirects on CORS preflights) */
  suiteUrl: string;
  /** Explicit shared-cookie domain, e.g. "example.org". Omit to derive it from the org's base_url. */
  cookieDomain?: string;
  /** The suite `registration` form people fill in (a form with a payment field), by id (UUID) or short name; the SDK keeps the id the suite returns. Interim: replaced by "the active registration form" lookup when the suite has form archival. */
  registrationFormId?: string;
};

/**
 * A `SuiteConfig` after the suite resolved the short name (`resolveOrg`): the org's id and the Supabase
 * connection details the browser needs. The SDK's calls take this; never write one by hand.
 */
export type ResolvedConfig = SuiteConfig & {
  /** The org's id in the Conference Suite (internal: keep it out of your code and URLs) */
  orgId: string;
  supabaseUrl: string;
  /** Supabase publishable (anon) key. Never a service-role key. */
  supabaseKey: string;
  /** The org's base_url (scopes the shared cookie) */
  orgUrl: string;
  /** The org's current short name (differs from `org` after a rename) */
  shortName: string;
  /** What people read: email sender, headings */
  label: string;
  timezone: string;
  /** The org's chosen colours (`{}` when it has none). Validated by the suite; `orgThemeVars` checks again before use. */
  theme?: Record<string, unknown>;
  currency: string;
};
