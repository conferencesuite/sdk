import type { Route } from "@playwright/test";

/** The suite lives on another origin from the site, so every mocked route answers CORS. */
export const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

export const json = (route: Route, status: number, body: unknown = {}) =>
  route.fulfill({ status, contentType: "application/json", headers: CORS, body: JSON.stringify(body) });

/** The id the mocked suite gives the example org (the SDK resolves it from the short name; sites never hold it). */
export const TEST_ORG_ID = "00000000-0000-4000-8000-0000000000aa";
/** The short name the example site is configured with (`NEXT_PUBLIC_ORG`, set in playwright.config.ts). */
export const TEST_ORG = "example";

/**
 * What `GET /api/org/by-name/{name}` answers (and, for the older specs, `GET /api/org/{id}`, whose extra fields
 * nobody reads): the org's public details and the Supabase connection details the browser needs.
 */
export const ORG = {
  id: TEST_ORG_ID,
  url: "https://example.org",
  name: "Example",
  shortName: "Example",
  shortNameLabel: "Example",
  alias: false,
  timezone: "America/Chicago",
  theme: {},
  currency: "usd",
  supabase: { url: "https://supabase.test", publishableKey: "test-publishable-key" },
};
