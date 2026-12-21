import type { Route } from "@playwright/test";

/** The suite lives on another origin from the site, so every mocked route answers CORS. */
export const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

export const json = (route: Route, status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
  route.fulfill({ status, contentType: "application/json", headers: { ...CORS, ...headers }, body: JSON.stringify(body) });

/** The id the mocked suite gives the example org (the SDK resolves it from the short name; sites never hold it). */
export const TEST_ORG_ID = "00000000-0000-4000-8000-0000000000aa";
/** The short name the example site is configured with (`NEXT_PUBLIC_ORG`, set in playwright.config.ts): the sandbox's test organization. */
export const TEST_ORG = process.env.E2E_ORG ?? "The-Soapbox";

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

type SignFile = { slot: number; name: string; size: number; content_type?: string };

/**
 * The suite's file-upload endpoints and the private storage behind them (an `https://r2.test/...` signed URL), mocked:
 * `check` answers per file name (default: ok), `sign` answers per file (default: a signed PUT URL), `put` is the status
 * the storage answers for the nth PUT (default 200), `gate` holds every PUT until released (to look at progress), and
 * `register` is what `PATCH /api/form/upload` answers. Returns what the page sent.
 */
export async function mockUploads(
  page: import("@playwright/test").Page,
  o: {
    check?: (name: string) => { ok: boolean; reason?: string; message?: string };
    checkStatus?: number;
    sign?: (file: SignFile) => { ok: false; reason: string; message: string } | undefined;
    signStatus?: number;
    put?: (n: number) => number;
    gate?: Promise<void>;
    register?: (body: { updates: { index: number; path: string }[] }) => unknown;
  } = {},
) {
  const checks: UploadCall[] = [];
  const signs: UploadCall[] = [];
  const puts: (UploadCall & { size: number })[] = [];
  const registered: UploadCall[] = [];
  await page.route("**/api/form/upload/check", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const body = req.postDataJSON() as { files: { name: string }[] };
    checks.push({ url: req.url(), method: req.method(), headers: req.headers(), body });
    if (o.checkStatus && o.checkStatus !== 200) return json(r, o.checkStatus, { message: "Forbidden" });
    return json(r, 200, { results: body.files.map((f) => ({ name: f.name, ...(o.check?.(f.name) ?? { ok: true }) })) });
  });
  await page.route("**/api/form/upload/sign", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const body = req.postDataJSON() as { submission_id: string; files: SignFile[] };
    signs.push({ url: req.url(), method: req.method(), headers: req.headers(), body });
    if (o.signStatus && o.signStatus !== 200) return json(r, o.signStatus, { message: "Forbidden" });
    return json(r, 200, {
      uploads: body.files.map((f) => {
        const refused = o.sign?.(f);
        if (refused) return { slot: f.slot, ...refused };
        return {
          slot: f.slot,
          ok: true,
          url: `https://r2.test/${ORG.id}/${body.submission_id}/${f.slot}?X-Signature=test`,
          method: "PUT",
          headers: { "content-type": f.content_type ?? "application/octet-stream" },
          expires_in: 300,
        };
      }),
    });
  });
  await page.route("**/api/form/upload", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const body = req.postDataJSON() as { updates: { index: number; path: string }[] };
    registered.push({ url: req.url(), method: req.method(), headers: req.headers(), body });
    const answer =
      o.register?.(body) ??
      { uploads: body.updates.reduce<(string | null)[]>((a, u) => Object.assign(a, { [u.index]: u.path }), []), rejected: [] };
    return json(r, 200, answer);
  });
  await page.route("https://r2.test/**", async (r) => {
    const req = r.request();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    puts.push({ url: req.url(), method: req.method(), headers: req.headers(), body: null, size: req.postDataBuffer()?.length ?? 0 });
    await o.gate;
    const status = o.put?.(puts.length) ?? 200;
    return r.fulfill({ status, headers: CORS, body: status === 200 ? "" : "denied" });
  });
  return { checks, signs, puts, registered };
}
