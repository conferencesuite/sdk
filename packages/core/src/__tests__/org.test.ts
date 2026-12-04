import { beforeEach, describe, expect, it, vi } from "vitest";
import { peekOrg, resetOrgCache, resolveOrg } from "../org";
import type { SuiteConfig } from "../types";

const config: SuiteConfig = { org: "Org-One", suiteUrl: "https://suite.test", cookieDomain: "example.org" };

const body = {
  id: "00000000-0000-4000-8000-000000000001",
  url: "https://one.example.com",
  name: "Org One",
  shortName: "Org-One",
  shortNameLabel: "Org One",
  alias: false,
  timezone: "America/Chicago",
  theme: {},
  currency: "usd",
  supabase: { url: "https://db.example.com", publishableKey: "pub" },
};
const ok = (over: object = {}) => Promise.resolve(new Response(JSON.stringify({ ...body, ...over }), { status: 200 }));

beforeEach(() => resetOrgCache());

describe("resolveOrg", () => {
  it("asks the suite by short name and returns the org id and the connection details", async () => {
    const f = vi.fn(() => ok());
    const r = await resolveOrg(config, f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledWith("https://suite.test/api/org/by-name/Org-One", { signal: expect.any(AbortSignal) });
    expect(r).toMatchObject({
      org: "Org-One",
      orgId: body.id,
      supabaseUrl: "https://db.example.com",
      supabaseKey: "pub",
      orgUrl: "https://one.example.com",
      shortName: "Org-One",
      label: "Org One",
      cookieDomain: "example.org",
    });
  });

  it("asks once for concurrent callers and for later ones", async () => {
    const f = vi.fn(() => ok());
    const [a, b] = await Promise.all([resolveOrg(config, f as unknown as typeof fetch), resolveOrg(config, f as unknown as typeof fetch)]);
    await resolveOrg({ ...config, org: "ORG-ONE" }, f as unknown as typeof fetch); // case-insensitive
    expect(f).toHaveBeenCalledTimes(1);
    expect(a.orgId).toBe(b.orgId);
  });

  it("asks again after ten minutes, so a rotated key or a rename is picked up", async () => {
    const f = vi.fn(() => ok());
    let t = 0;
    await resolveOrg(config, f as unknown as typeof fetch, () => t);
    t = 9 * 60_000;
    await resolveOrg(config, f as unknown as typeof fetch, () => t);
    expect(f).toHaveBeenCalledTimes(1);
    t = 11 * 60_000;
    await resolveOrg(config, f as unknown as typeof fetch, () => t);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("reports the current name when the configured one is an old name", async () => {
    const r = await resolveOrg({ ...config, org: "old-name" }, (() => ok({ alias: true })) as unknown as typeof fetch);
    expect(r.org).toBe("old-name");
    expect(r.shortName).toBe("Org-One");
  });

  it("says what is wrong, and does not cache a failure", async () => {
    const missing = vi.fn(() => Promise.resolve(new Response("{}", { status: 404 })));
    await expect(resolveOrg(config, missing as unknown as typeof fetch)).rejects.toMatchObject({ code: "org_not_found", status: 404 });
    const limited = vi.fn(() => Promise.resolve(new Response("{}", { status: 429 })));
    await expect(resolveOrg(config, limited as unknown as typeof fetch)).rejects.toMatchObject({ code: "rate_limited" });
    const offline = vi.fn(() => Promise.reject(new Error("offline")));
    await expect(resolveOrg(config, offline as unknown as typeof fetch)).rejects.toMatchObject({ code: "network" });
    const f = vi.fn(() => ok());
    await expect(resolveOrg(config, f as unknown as typeof fetch)).resolves.toMatchObject({ orgId: body.id });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("peekOrg gives a resolved org without asking, and nothing before or after it is fresh", async () => {
    const f = vi.fn(() => ok());
    let t = 0;
    expect(peekOrg(config, () => t)).toBeNull();
    await resolveOrg(config, f as unknown as typeof fetch, () => t);
    expect(peekOrg(config, () => t)).toMatchObject({ orgId: body.id, org: "Org-One" });
    expect(peekOrg({ ...config, org: "org-one" }, () => t)).not.toBeNull(); // case-insensitive
    expect(peekOrg({ ...config, org: "another" }, () => t)).toBeNull();
    t = 11 * 60_000;
    expect(peekOrg(config, () => t)).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("does not trust an answer that is missing what the SDK needs", async () => {
    for (const bad of [{ supabase: undefined }, { supabase: { url: "https://db.example.com" } }, { id: "" }, { shortNameLabel: undefined }]) {
      resetOrgCache();
      await expect(resolveOrg(config, (() => ok(bad)) as unknown as typeof fetch)).rejects.toMatchObject({ code: "org_unavailable" });
    }
    resetOrgCache();
    const html = () => Promise.resolve(new Response("<html>", { status: 200 }));
    await expect(resolveOrg(config, html as unknown as typeof fetch)).rejects.toMatchObject({ code: "org_unavailable" });
  });

  it("refuses a missing short name without asking", async () => {
    const f = vi.fn();
    await expect(resolveOrg({ ...config, org: "  " }, f as unknown as typeof fetch)).rejects.toMatchObject({ code: "org_not_configured" });
    expect(f).not.toHaveBeenCalled();
  });

  it("keeps a different suite or org separate", async () => {
    const f = vi.fn(() => ok());
    await resolveOrg(config, f as unknown as typeof fetch);
    await resolveOrg({ ...config, suiteUrl: "https://other.test" }, f as unknown as typeof fetch);
    await resolveOrg({ ...config, org: "another" }, f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledTimes(3);
  });
});
