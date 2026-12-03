import { getOrg } from "@conferencesuite/core/auth/api";
import { cookieDomainFor } from "@conferencesuite/core/cookie-domain";
import type { SuiteConfig } from "@conferencesuite/core/types";

// The org's base_url, learned once per server process (it does not change while the site runs).
const baseUrls = new Map<string, string>();

/**
 * The Domain the session cookie must use on this host (".example.org"), or undefined for a host-only cookie. Same rule
 * as the browser: `config.cookieDomain` if set, else the org's `base_url` from the suite, and only on a host inside it.
 * Offline or suite down: host-only for this request, and the next one tries again.
 */
export async function serverCookieDomain(
  config: SuiteConfig,
  hostname: string | null | undefined,
  doFetch: typeof fetch = fetch,
): Promise<string | undefined> {
  let orgBaseUrl = baseUrls.get(config.orgId);
  if (!config.cookieDomain && !orgBaseUrl) {
    try {
      orgBaseUrl = (await getOrg(config, doFetch)).url;
      baseUrls.set(config.orgId, orgBaseUrl);
    } catch {
      return undefined;
    }
  }
  return cookieDomainFor({ hostname, explicit: config.cookieDomain, orgBaseUrl });
}

/** For tests. */
export function resetServerDomainCache(): void {
  baseUrls.clear();
}
