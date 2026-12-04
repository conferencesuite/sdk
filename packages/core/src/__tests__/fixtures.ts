import type { ResolvedConfig } from "../types";

/** A config as `resolveOrg` returns it, for tests of calls that need the org id. */
export const resolved = (over: Partial<ResolvedConfig> = {}): ResolvedConfig => ({
  org: "org-one",
  suiteUrl: "https://suite.test",
  orgId: "org-1",
  supabaseUrl: "https://x.supabase.co",
  supabaseKey: "anon",
  orgUrl: "https://one.example.com",
  shortName: "Org-One",
  label: "Org One",
  timezone: "America/Chicago",
  currency: "usd",
  ...over,
});
