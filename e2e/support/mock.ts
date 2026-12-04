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

export type UploadCall = { url: string; method: string; headers: Record<string, string>; body: unknown };

/**
 * The suite's file-upload endpoints and the storage bucket behind them, mocked:
 * `check` answers per file name (default: ok), `storageStatus` is what the bucket answers,
 * and `register` is what `PATCH /api/form/upload` answers. Returns what the page sent.
 */
export async function mockUploads(
  page: import("@playwright/test").Page,
  o: {
    check?: (name: string) => { ok: boolean; reason?: string; message?: string };
    checkStatus?: number;
    storageStatus?: number;
    register?: (body: { updates: { index: number; path: string }[] }) => unknown;
  } = {},
) {
  const checks: UploadCall[] = [];
  const stored: string[] = [];
  const registered: UploadCall[] = [];
  await page.route("**/api/form/upload/check", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const body = req.postDataJSON() as { files: { name: string }[] };
    checks.push({ url: req.url(), method: req.method(), headers: req.headers(), body });
    if (o.checkStatus && o.checkStatus !== 200) return json(r, o.checkStatus, { message: "Forbidden" });
    return json(r, 200, { results: body.files.map((f) => ({ name: f.name, ...(o.check?.(f.name) ?? { ok: true }) })) });
  });
  await page.route("**/api/form/upload", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const body = req.postDataJSON() as { updates: { index: number; path: string }[] };
    registered.push({ url: req.url(), method: req.method(), headers: req.headers(), body });
    const answer = o.register?.(body) ?? { uploads: body.updates.map((u) => u.path), rejected: [] };
    return json(r, 200, answer);
  });
  await page.route("https://supabase.test/storage/v1/object/submissions/**", async (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    if (o.storageStatus && o.storageStatus !== 200) return json(r, o.storageStatus, { message: "denied", error: "denied", statusCode: String(o.storageStatus) });
    stored.push(decodeURIComponent(new URL(r.request().url()).pathname.replace("/storage/v1/object/submissions/", "")));
    return json(r, 200, { Key: "k", Id: "i" });
  });
  return { checks, stored, registered };
}
