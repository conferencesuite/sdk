import { cookieDomainFor } from "@conferencesuite/core/cookie-domain";
import type { ResolvedConfig } from "@conferencesuite/core/types";

/**
 * The Domain the session cookie must use on this host (".example.org"), or undefined for a host-only cookie. Same rule
 * as the browser: `config.cookieDomain` if set, else the org's `base_url` (learned when the org was resolved), and only
 * on a host inside it.
 */
export function serverCookieDomain(config: ResolvedConfig, hostname: string | null | undefined): string | undefined {
  return cookieDomainFor({ hostname, explicit: config.cookieDomain, orgBaseUrl: config.orgUrl });
}
