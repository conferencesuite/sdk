import { SuiteError } from "./errors";
import type { ResolvedConfig, SuiteConfig } from "./types";

type Fetch = typeof fetch;

type OrgResponse = {
  id: string;
  url: string;
  shortName: string;
  shortNameLabel: string;
  timezone: string;
  theme?: Record<string, unknown>;
  currency: string;
  supabase: { url: string; publishableKey: string };
};

// Checked by hand, not with zod: every component imports this file and must stay small
function parse(body: unknown): OrgResponse {
  const o = body as Partial<OrgResponse> | null;
  const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
  if (
    !o ||
    !text(o.id) || !text(o.url) || !text(o.shortName) || !text(o.shortNameLabel) || !text(o.timezone) || !text(o.currency) ||
    !o.supabase || !text(o.supabase.url) || !text(o.supabase.publishableKey)
  ) {
    throw new SuiteError("The Conference Suite answered with something we did not expect. Try again.", "org_unavailable");
  }
  return o as OrgResponse;
}

/** Resolved orgs are kept for a while, so a rotated key or a rename is picked up without a redeploy. */
const TTL_MS = 10 * 60_000;
const TIMEOUT_MS = 5_000;
const cache = new Map<string, { at: number; value: Promise<ResolvedConfig> }>();
// The same answers, readable without waiting, for code that renders once they exist
const settled = new Map<string, { at: number; value: ResolvedConfig }>();

const keyOf = (config: SuiteConfig) => `${config.suiteUrl}|${config.org.toLowerCase()}`;

/** Forget what was resolved (tests, or after a failure you want retried now). */
export function resetOrgCache(): void {
  cache.clear();
  settled.clear();
}

/** The org if it was already resolved (and is still fresh), else null. Never asks the suite. */
export function peekOrg(config: SuiteConfig, now: () => number = Date.now): ResolvedConfig | null {
  const hit = settled.get(keyOf(config));
  return hit && now() - hit.at < TTL_MS ? { ...hit.value, ...config } : null;
}

async function load(config: SuiteConfig, doFetch: Fetch): Promise<ResolvedConfig> {
  const org = config.org?.trim();
  if (!org) throw new SuiteError("Set `org` in your Conference Suite config to your short name.", "org_not_configured");
  let res: Response;
  try {
    // A suite that is down must not stall every page: give up after a few seconds
    res = await doFetch(`${config.suiteUrl}/api/org/by-name/${encodeURIComponent(org)}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new SuiteError("We could not reach the Conference Suite. Check your connection and try again.", "network");
  }
  if (res.status === 404) {
    throw new SuiteError(`No organization has the short name "${org}". Check \`org\` in your config.`, "org_not_found", 404);
  }
  if (res.status === 429) throw new SuiteError("Too many requests. Try again in a minute.", "rate_limited", 429);
  if (!res.ok) throw new SuiteError("We could not load this organization. Try again.", "org_unavailable", res.status);
  const body = parse(await res.json().catch(() => null));
  return {
    ...config,
    orgId: body.id,
    supabaseUrl: body.supabase.url,
    supabaseKey: body.supabase.publishableKey,
    orgUrl: body.url,
    shortName: body.shortName,
    label: body.shortNameLabel,
    timezone: body.timezone,
    theme: body.theme && typeof body.theme === "object" ? body.theme : {},
    currency: body.currency,
  };
}

/**
 * Turn the host's short name into everything the SDK needs: the org id and the Supabase connection
 * details come from the suite (`GET /api/org/by-name/{name}`), so none of them sit in the host's code.
 * One request per org per page load (concurrent callers share it); a failure is not cached. The values
 * are not secret (the browser needs them) and are never logged or persisted by the SDK.
 */
export function resolveOrg(config: SuiteConfig, doFetch: Fetch = fetch, now: () => number = Date.now): Promise<ResolvedConfig> {
  const key = keyOf(config);
  const hit = cache.get(key);
  if (hit && now() - hit.at < TTL_MS) return hit.value.then((v) => ({ ...v, ...config }));
  const value = load(config, doFetch);
  cache.set(key, { at: now(), value });
  void value.then((v) => settled.set(key, { at: now(), value: v }), () => {});
  value.catch(() => {
    if (cache.get(key)?.value === value) cache.delete(key);
  });
  return value;
}
