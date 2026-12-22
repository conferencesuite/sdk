import { resolved } from "../../__tests__/fixtures";
import { describe, expect, it, vi } from "vitest";
import { SuiteError } from "../../errors";
import { createFormCheckout, getCatalog, getRegistrationForm, submitRegistration } from "../api";
import { type Catalog, addonEligible, emptySelection, hasSelection, selectedTierId, selectionBody, selectionLines } from "../catalog";
import { createDraftStore } from "../draft";
import { registrationMessage } from "../errors";
import { formatDay, registrationState } from "../options";
import type { Details, FormField } from "../types";
import { buildSubmissionData, entryBounds, validateDetails, validateValues } from "../validation";

const config = resolved();
const details: Details = { fname: "Ada", lname: "Lovelace", email: "ada@example.com", institution: "Analytical Engines" };

const offer = (id: string, amount: number, over: object = {}) => ({ id, label: "", amount, currency: "usd", startsAt: null, endsAt: null, remaining: null, ...over });
const catalog = (over: Partial<Catalog> = {}): Catalog => ({
  currency: "usd",
  registration: { startDate: null, endDate: null, windowOpen: true },
  subscriptionActive: true,
  stripeAccount: "acct_1",
  publishableKey: "pk_test_1",
  tiers: [
    { id: "t-ec", name: "Early career", description: "", hidden: false, remaining: null, offers: [offer("o-ec", 25000, { label: "Early bird" })] },
    { id: "t-pro", name: "Professional", description: "", hidden: false, remaining: 3, offers: [offer("o-pro", 45000)] },
  ],
  addons: [
    { id: "a-boat", category: "excursion", name: "Harbour boat", description: "", maxPerPerson: 2, requiresRegistration: true, eligibleTierIds: null, remaining: 10, offers: [offer("o-boat", 2000)] },
    { id: "a-gala", category: "food", name: "Gala dinner", description: "", maxPerPerson: 1, requiresRegistration: true, eligibleTierIds: ["t-pro"], remaining: null, offers: [offer("o-gala", 6000)] },
  ],
  ...over,
});

describe("registrationState", () => {
  it("takes open/closed from the suite's windowOpen, and uses today only to word it", () => {
    expect(registrationState(catalog()).kind).toBe("open");
    const closed = catalog({ registration: { startDate: "2027-01-08", endDate: null, windowOpen: false } });
    expect(registrationState(closed, "2026-12-01")).toEqual({ kind: "opens_soon", startDate: "2027-01-08" });
    expect(registrationState(closed, "2027-03-20").kind).toBe("closed");
    expect(registrationState(catalog({ registration: { startDate: null, endDate: null, windowOpen: false } })).kind).toBe("closed");
  });

  it("is unavailable without a plan, an account, or anything on sale", () => {
    expect(registrationState(catalog({ subscriptionActive: false })).kind).toBe("unavailable");
    expect(registrationState(catalog({ stripeAccount: null })).kind).toBe("unavailable");
    expect(registrationState(catalog({ tiers: [], addons: [] })).kind).toBe("unavailable");
  });

  it("formats a day without shifting time zones", () => {
    expect(formatDay("2027-01-08")).toBe("January 8, 2027");
  });
});

describe("selection", () => {
  const c = catalog();

  it("prices a tier and add-ons from the catalog, with names that carry the offer label", () => {
    const { lines, total, currency } = selectionLines(c, { tierOfferId: "o-ec", addons: { "o-boat": 2 }, code: "" });
    expect(lines.map((l) => [l.name, l.quantity, l.amount])).toEqual([["Early career · Early bird", 1, 25000], ["Harbour boat", 2, 4000]]);
    expect(total).toBe(29000);
    expect(currency).toBe("usd");
  });

  it("knows the chosen tier, who may take an add-on, and whether anything is chosen", () => {
    expect(selectedTierId(c, { tierOfferId: "o-pro", addons: {}, code: "" })).toBe("t-pro");
    expect(addonEligible(c.addons[0], null)).toBe(true);
    expect(addonEligible(c.addons[1], "t-ec")).toBe(false);
    expect(addonEligible(c.addons[1], "t-pro")).toBe(true);
    expect(addonEligible(c.addons[1], null)).toBe(false);
    expect(hasSelection(emptySelection())).toBe(false);
    expect(hasSelection({ tierOfferId: null, addons: { "o-boat": 1 }, code: "" })).toBe(true);
  });

  it("sends only what was chosen, and the code when there is one", () => {
    expect(selectionBody({ tierOfferId: "o-ec", addons: { "o-boat": 2, "o-gala": 0 }, code: " SPEAK " })).toEqual({
      tier_offer_id: "o-ec",
      addons: [{ offer_id: "o-boat", quantity: 2 }],
      code: "SPEAK",
    });
    expect(selectionBody(emptySelection())).toEqual({ addons: [] });
  });
});

describe("validateDetails", () => {
  it("accepts a full profile", () => expect(validateDetails(details)).toEqual({}));
  it("flags each gap by field", () => {
    expect(Object.keys(validateDetails({ fname: "", lname: " ", email: "nope", institution: "MI" })).sort()).toEqual(
      ["email", "fname", "institution", "lname"],
    );
  });
});

describe("validateValues / buildSubmissionData", () => {
  const fields: FormField[] = [
    { id: "q1", type: "text", title: "Dietary needs", description: "", required: false },
    { id: "q2", type: "select", title: "Workshop", description: "", required: true, items: [{ key: "a" }, { key: "b" }] },
    { id: "q3", type: "person", title: "Guest", description: "", required: false, repeatable: true, maxItems: 2, extras: { email: false } },
    { id: "pay", type: "payment", title: "Payment", description: "", required: true },
    { id: "up", type: "dropzone", title: "File", description: "", required: false },
  ];

  it("requires required fields, and checks select choices", () => {
    expect(validateValues(fields, {})).toEqual({ q2: "This is required." });
    expect(validateValues(fields, { q2: "z" })).toEqual({ q2: "Choose one of the options." });
    expect(validateValues(fields, { q2: "a" })).toEqual({});
  });

  it("checks people entry by entry and caps repeatable entries", () => {
    const half = { fname: "Al", lname: "", email: "", affiliation: "" };
    expect(validateValues(fields, { q2: "a", q3: [half] }).q3).toMatch(/first and last name/);
    const ok = { fname: "Al", lname: "Li", email: "", affiliation: "MIT" };
    expect(validateValues(fields, { q2: "a", q3: [ok] })).toEqual({});
    expect(validateValues(fields, { q2: "a", q3: [ok, ok, ok] }).q3).toBe("Add at most 2.");
  });

  it("enforces word and length limits", () => {
    const f: FormField[] = [{ id: "t", type: "textarea", title: "Why", description: "", required: false, maxWords: 3 }];
    expect(validateValues(f, { t: "one two three four" }).t).toMatch(/3 words/);
    expect(validateValues(f, { t: "one two three" })).toEqual({});
  });

  it("builds the submission: askable fields only, payment last, repeatable as a list", () => {
    const data = buildSubmissionData(fields, { q1: " vegan ", q2: "a", q3: [{ fname: "Al", lname: "Li", email: "", affiliation: "MIT" }] }, { fieldId: "pay", sessionId: "cs_1" });
    expect(data.map((d) => d.id)).toEqual(["q1", "q2", "q3", "pay"]);
    expect(data[0].value).toBe("vegan");
    expect(Array.isArray(data[2].value)).toBe(true);
    expect(data[3]).toEqual({ id: "pay", title: "payment", value: "cs_1" });
  });

  it("derives entry bounds", () => {
    expect(entryBounds(fields[0])).toEqual([1, 1]);
    expect(entryBounds(fields[2])).toEqual([0, 2]);
  });
});

describe("draft store", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  const draft = { details, values: { q1: "x" }, selection: { tierOfferId: "o-ec", addons: { "o-boat": 1 }, code: "" } };

  it("round-trips, expires after a day, and clears", () => {
    const s = createDraftStore(mem());
    s.save("f", draft, 1000);
    expect(s.load("f", 2000)?.selection.tierOfferId).toBe("o-ec");
    expect(s.load("f", 1000 + 25 * 3600 * 1000)).toBeNull();
    s.clear("f");
    expect(s.load("f", 2000)).toBeNull();
  });

  it("survives missing or throwing storage", () => {
    expect(createDraftStore(undefined).load("f")).toBeNull();
    const bad = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } };
    const s = createDraftStore(bad);
    expect(() => s.save("f", draft)).not.toThrow();
    expect(s.load("f")).toBeNull();
  });
});

describe("api", () => {
  const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

  it("maps the suite's guard codes to typed errors with friendly messages", async () => {
    for (const [status, code, text] of [
      [403, "registration_closed", /not open/],
      [409, "already_registered", /already registered/],
      [402, "registration_limit", /full/],
      [402, "member_limit", /isn't accepting/],
      [409, "sold_out", /sold out/],
      [400, "invalid_code", /access code/],
      [409, "addon_limit", /most of an add-on/],
    ] as const) {
      const f = reply(status, { message: "server words", code });
      const err = await createFormCheckout(config, { formId: "f", fieldId: "p", selection: { tierOfferId: "o-ec", addons: { "o-boat": 1 }, code: "" }, details, returnUrl: "https://x/y", isPublic: true }, { fetch: f }).catch((e) => e);
      expect(err).toBeInstanceOf(SuiteError);
      expect(err.code).toBe(code);
      expect(err.status).toBe(status);
      expect(registrationMessage(err)).toMatch(text);
    }
  });

  it("reports a network failure as such", async () => {
    const err = await getCatalog(config, undefined, { fetch: vi.fn(async () => { throw new TypeError("Failed to fetch"); }) }).catch((e) => e);
    expect(err.code).toBe("network");
    expect(registrationMessage(err)).toMatch(/reach the server/);
  });

  it("sends the checkout body, with Bearer only when signed in", async () => {
    const f = reply(200, { clientSecret: "cs_secret" });
    await createFormCheckout(config, { formId: "f", fieldId: "p", selection: { tierOfferId: "o-ec", addons: { "o-boat": 1 }, code: "" }, details, returnUrl: "https://x/y", isPublic: true }, { fetch: f });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://suite.test/api/stripe/form-checkout");
    expect(new Headers(init.headers).get("Authorization")).toBeNull();
    expect(JSON.parse(init.body as string)).toMatchObject({
      org_id: "org-1",
      form_id: "f",
      tier_offer_id: "o-ec",
      addons: [{ offer_id: "o-boat", quantity: 1 }],
      email: "ada@example.com",
      is_public: true,
    });
    expect(JSON.parse(init.body as string).price_id).toBeUndefined();

    const g = reply(200, { clientSecret: "cs_secret" });
    await createFormCheckout(config, { formId: "f", fieldId: "p", selection: { tierOfferId: "o-ec", addons: { "o-boat": 1 }, code: "" }, details, returnUrl: "https://x/y", isPublic: true }, { fetch: g, token: "tok" });
    expect(new Headers((g.mock.calls[0] as unknown as [string, RequestInit])[1].headers).get("Authorization")).toBe("Bearer tok");
  });

  it("sends the answers with the checkout, and leaves the field out when there are none (older callers)", async () => {
    const sel = { tierOfferId: "o-ec", addons: {}, code: "" };
    const answers = [{ id: "q1", title: "Diet", value: "vegan" }];
    const withAnswers = reply(200, { clientSecret: "cs" });
    await createFormCheckout(config, { formId: "f", fieldId: "p", selection: sel, details, returnUrl: "https://x/y", isPublic: true, answers }, { fetch: withAnswers });
    expect(JSON.parse(((withAnswers.mock.calls[0] as unknown as [string, RequestInit])[1].body) as string).answers).toEqual(answers);
    const without = reply(200, { clientSecret: "cs" });
    await createFormCheckout(config, { formId: "f", fieldId: "p", selection: sel, details, returnUrl: "https://x/y", isPublic: true }, { fetch: without });
    expect("answers" in JSON.parse(((without.mock.calls[0] as unknown as [string, RequestInit])[1].body) as string)).toBe(false);
  });

  it("submits as a guest with user_json, and as a member without it", async () => {
    const guest = reply(201, { id: "s1" });
    await submitRegistration(config, { formId: "f", data: [], guest: details }, { fetch: guest });
    expect(JSON.parse(((guest.mock.calls[0] as unknown as [string, RequestInit])[1].body) as string).user_json).toMatchObject({ email: "ada@example.com" });

    const member = reply(201, { id: "s1" });
    await submitRegistration(config, { formId: "f", data: [], guest: details }, { fetch: member, token: "tok" });
    expect(JSON.parse(((member.mock.calls[0] as unknown as [string, RequestInit])[1].body) as string).user_json).toBeUndefined();
  });

  it("reads the form and the catalog from the suite, with a code when given", async () => {
    const f = reply(200, { id: "f", schema: [] });
    await getRegistrationForm(config, "f", { fetch: f });
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe("https://suite.test/api/form?id=f&org_id=org-1");
    // A short name goes in the same query, and is encoded
    await getRegistrationForm(config, "spring-2027", { fetch: f });
    expect((f.mock.calls[1] as unknown as [string])[0]).toBe("https://suite.test/api/form?id=spring-2027&org_id=org-1");
    const c = reply(200, catalog());
    await getCatalog(config, undefined, { fetch: c });
    expect((c.mock.calls[0] as unknown as [string])[0]).toBe("https://suite.test/api/registration/catalog?org_id=org-1");
    await getCatalog(config, " SPEAK ", { fetch: c });
    expect((c.mock.calls[1] as unknown as [string])[0]).toBe("https://suite.test/api/registration/catalog?org_id=org-1&code=SPEAK");
  });
});
