import Ajv2020 from "ajv/dist/2020.js";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Contract test: the public API's real answers against `openapi/openapi.json`.
 *
 * It calls the unauthenticated GET operations of a running suite for a test organization and checks each answer's
 * status is documented and its body matches the documented schema for that status. Run it against production's suite
 * (the demo organizations live there) or the test site:
 *
 *   SUITE_URL=https://www.conferencesuite.net CONTRACT_ORG_ID=<uuid> yarn test:contract
 *
 * Signed-in operations are not called here (they need a session); their shapes are covered by the mocked browser
 * specs and by the suite's own tests. Read-only: nothing is created or changed.
 */
const SUITE_URL = (process.env.SUITE_URL ?? "https://www.conferencesuite.net").replace(/\/$/, "");
// The Soapbox, the long-lived test organization
const ORG_ID = process.env.CONTRACT_ORG_ID ?? "f16d319c-3a1b-458e-a329-1240cf7b7d5b";
// A second, different organization (the Japan test org), to check one org's answers are never another's
const OTHER_ORG_ID = process.env.CONTRACT_OTHER_ORG_ID ?? "613a0677-a13e-41b1-9892-638bf95e07ca";
const UNKNOWN_ORG = "00000000-0000-4000-8000-000000000000";

type Operation = { operationId: string; responses: Record<string, { content?: { "application/json"?: { schema: object } } }> };
const spec = JSON.parse(readFileSync(new URL("../openapi/openapi.json", import.meta.url), "utf8")) as { paths: Record<string, Record<string, Operation>> };

// Formats are the suite's own checks (uuid, email, date-time...); here the shape is what matters
const ajv = new Ajv2020({ strict: false, validateFormats: false, allErrors: true });

function operation(path: string, method: string): Operation {
  const op = spec.paths[path]?.[method];
  if (!op) throw new Error(`${method.toUpperCase()} ${path} is not in openapi.json`);
  return op;
}

/**
 * The suite is a real server behind Netlify's edge: a cold start or a slow edge node must not fail the nightly run. Each
 * request gets 15 seconds and one more try after a timeout, a dropped connection or a gateway error (502, 503, 504).
 * Anything else, including a 500 or a body that breaks the contract, is returned as it came and fails the test.
 */
async function get(url: string, init: RequestInit = {}): Promise<Response> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
      if (![502, 503, 504].includes(res.status) || attempt === 1) return res;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

/** Call one operation and check the status and body against the contract. Returns what came back. */
async function check(path: string, method: string, url: string, init: RequestInit = {}) {
  const op = operation(path, method);
  const res = await get(`${SUITE_URL}${url}`, init);
  const status = String(res.status);
  const documented = op.responses[status];
  expect(documented, `${op.operationId}: status ${status} is not documented (documented: ${Object.keys(op.responses).join(", ")})`).toBeTruthy();
  const schema = documented.content?.["application/json"]?.schema;
  let body: unknown = null;
  if (schema) {
    body = await res.json();
    const validate = ajv.compile(schema);
    const ok = validate(body);
    expect(ok, `${op.operationId} ${status}: ${ajv.errorsText(validate.errors, { dataVar: "body" })}\n${JSON.stringify(body).slice(0, 400)}`).toBe(true);
  }
  return { res, body };
}

describe(`public API contract against ${SUITE_URL}`, () => {
  it("getOrg: the organization", async () => {
    const { res, body } = await check("/api/org/{id}", "get", `/api/org/${ORG_ID}`);
    expect(res.status).toBe(200);
    expect((body as { id: string }).id).toBe(ORG_ID);
  });

  it("getRegistrationCatalog: tiers and add-ons", async () => {
    const { res } = await check("/api/registration/catalog", "get", `/api/registration/catalog?org_id=${ORG_ID}`);
    expect(res.status).toBe(200);
  });

  it("getRegistrationCatalog: an unknown organization is a documented refusal, not a crash", async () => {
    const { res } = await check("/api/registration/catalog", "get", `/api/registration/catalog?org_id=${UNKNOWN_ORG}`);
    expect(res.status).toBeLessThan(500);
  });

  it("getRegistrationProducts: the public price list", async () => {
    await check("/api/stripe/registration-product", "get", `/api/stripe/registration-product?org_id=${ORG_ID}`);
  });

  it("getSchedule: the schedule; an unchanged one may answer 304", async () => {
    const { res } = await check("/api/schedule", "get", `/api/schedule?org_id=${ORG_ID}`);
    const etag = res.headers.get("etag");
    expect(etag, "the schedule sends an ETag").toBeTruthy();
    // The suite answers 304 for its own ETag. Behind Netlify's edge the ETag is rewritten, so a 200 is what is
    // seen in production today (suite issue filed); both are documented, and a 200 must still match the schema.
    await check("/api/schedule", "get", `/api/schedule?org_id=${ORG_ID}`, { headers: { "If-None-Match": etag! } });
  });

  it("isolation: two organizations never get each other's schedule (a shared cache keyed without the query would)", async () => {
    const [a, b] = await Promise.all(
      [ORG_ID, OTHER_ORG_ID].map(async (org) => {
        const res = await get(`${SUITE_URL}/api/schedule?org_id=${org}&cb=${Date.now()}`);
        // Without the cache-buster the edge answers: that is the request a visitor makes
        const plain = await get(`${SUITE_URL}/api/schedule?org_id=${org}`);
        return { fresh: res.ok ? await res.json() : null, plain: plain.ok ? await plain.json() : null };
      }),
    );
    for (const [name, x] of [["first", a], ["second", b]] as const) {
      if (!x.fresh || !x.plain) return; // an org without a published schedule has nothing to compare
      // What the visitor gets must be what the organization itself has
      expect(x.plain.version, `${name} organization: the schedule a visitor gets differs from the organization's own`).toBe(x.fresh.version);
    }
    // Two organizations with a schedule each must not share one (an empty schedule can legitimately be identical)
    if (a.plain.sessions.length && b.plain.sessions.length) expect(a.plain.version).not.toBe(b.plain.version);
  });

  it("checkEmail: an address with no account", async () => {
    const email = `contract-${Date.now()}@example.test`;
    await check("/api/auth/{org_id}", "get", `/api/auth/${ORG_ID}?email=${encodeURIComponent(email)}`);
  });

  it("checkEmail: a missing address is a documented 400", async () => {
    const { res } = await check("/api/auth/{org_id}", "get", `/api/auth/${ORG_ID}?email=`);
    expect(res.status).toBe(400);
  });

  it("getForm: a public form, by short name or id (skipped until the org has one)", async () => {
    const list = await get(`${SUITE_URL}/api/form?org_id=${ORG_ID}`);
    const forms = list.ok ? ((await list.json()) as { id: string }[]) : [];
    if (!forms.length) return; // nothing public to read yet
    await check("/api/form", "get", `/api/form?org_id=${ORG_ID}&id=${forms[0].id}`);
  });

  it("every operation in the spec is one this test knows about or has deliberately left out", () => {
    const covered = new Set(["getOrg", "getRegistrationCatalog", "getRegistrationProducts", "getSchedule", "checkEmail", "getForm"]);
    const leftOut = new Set([
      "elevateAccount", "getRegistrationCheckoutStatus", "checkFormUploads", "signFormUploads", "registerFormUploads",
      "getEntryHistory", "submitForm", "createFormCheckout", "getScheduleIcal", "getMySchedule", "putMySchedule", "listVideos",
    ]);
    const all = Object.values(spec.paths).flatMap((p) => Object.values(p).map((o) => o.operationId));
    const unknown = all.filter((id) => !covered.has(id) && !leftOut.has(id));
    // A new endpoint must be covered here or listed as left out, on purpose
    expect(unknown).toEqual([]);
  });
});
