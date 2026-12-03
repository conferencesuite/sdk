import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SuiteConfig } from "@conferencesuite/core/types";

type Handlers = { getAll: () => { name: string; value: string }[]; setAll: (c: { name: string; value: string; options?: object }[]) => void };
const captured: { url?: string; key?: string; options?: { cookieOptions?: { domain?: string }; global?: { headers?: Record<string, string> }; cookies: Handlers } } = {};
let getUser = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: (url: string, key: string, options: (typeof captured)["options"]) => {
    Object.assign(captured, { url, key, options });
    return { auth: { getUser: () => getUser(options) } };
  },
}));

const { isProtected, updateSession, createSuiteProxy } = await import("../proxy");
const { resetServerDomainCache, serverCookieDomain } = await import("../domain");

const config: SuiteConfig = { orgId: "org-1", suiteUrl: "https://suite.test", supabaseUrl: "https://sb.test", supabaseKey: "pub", cookieDomain: "example.org" };
const req = (url: string, init?: ConstructorParameters<typeof NextRequest>[1]) => new NextRequest(url, init);

beforeEach(() => {
  getUser = vi.fn(async () => ({ data: { user: null } }));
  resetServerDomainCache();
  for (const k of Object.keys(captured)) delete (captured as Record<string, unknown>)[k];
});

describe("isProtected", () => {
  it("matches a path and everything under it, nothing that merely starts with the same letters", () => {
    expect(isProtected("/account", ["/account"])).toBe(true);
    expect(isProtected("/account/orders", ["/account"])).toBe(true);
    expect(isProtected("/accounting", ["/account"])).toBe(false);
    expect(isProtected("/", ["/account"])).toBe(false);
    expect(isProtected("/account", undefined)).toBe(false);
  });
});

describe("updateSession", () => {
  it("builds the client from the config with the org header, and the shared cookie domain on a host inside it", async () => {
    await updateSession(req("https://2027.example.org/schedule"), config);
    expect(captured.url).toBe("https://sb.test");
    expect(captured.key).toBe("pub");
    expect(captured.options?.global?.headers).toEqual({ org_id: "org-1" });
    expect(captured.options?.cookieOptions).toEqual({ domain: ".example.org" });
  });

  it("keeps cookies host-only on a host outside the domain (localhost, previews)", async () => {
    await updateSession(req("http://localhost:3000/"), config);
    expect(captured.options?.cookieOptions).toBeUndefined();
  });

  it("passes the request's cookies to Supabase and copies refreshed ones to the request and the response", async () => {
    getUser = vi.fn(async (options: NonNullable<(typeof captured)["options"]>) => {
      expect(options.cookies.getAll()).toEqual([{ name: "sb-x-auth-token", value: "old" }]);
      options.cookies.setAll([{ name: "sb-x-auth-token", value: "new", options: { path: "/", maxAge: 100 } }]);
      return { data: { user: { id: "u1" } } };
    });
    const request = req("https://a.test/", { headers: { cookie: "sb-x-auth-token=old" } });
    const response = await updateSession(request, config);
    expect(request.cookies.get("sb-x-auth-token")?.value).toBe("new");
    expect(response.cookies.get("sb-x-auth-token")?.value).toBe("new");
    expect(response.cookies.get("sb-x-auth-token")?.maxAge).toBe(100);
  });

  it("redirects a visitor from a protected path (query dropped), lets a signed-in person through, ignores other paths", async () => {
    const options = { protect: { paths: ["/account"], redirectTo: "/login" } };
    const redirected = await updateSession(req("https://a.test/account/orders?x=1"), config, options);
    expect(redirected.status).toBe(307);
    expect(redirected.headers.get("location")).toBe("https://a.test/login");

    expect((await updateSession(req("https://a.test/schedule"), config, options)).headers.get("location")).toBeNull();

    getUser = vi.fn(async () => ({ data: { user: { id: "u1" } } }));
    expect((await updateSession(req("https://a.test/account"), config, options)).headers.get("location")).toBeNull();
  });

  it("createSuiteProxy binds the config and options", async () => {
    const proxy = createSuiteProxy(config, { protect: { paths: ["/account"] } });
    expect((await proxy(req("https://a.test/account"))).headers.get("location")).toBe("https://a.test/");
  });
});

describe("serverCookieDomain", () => {
  const noExplicit: SuiteConfig = { ...config, cookieDomain: undefined };
  const org = (url: string) => vi.fn(async () => new Response(JSON.stringify({ id: "org-1", url, name: "n", shortName: null }), { status: 200 })) as unknown as typeof fetch;

  it("derives the domain from the org's base_url once, then remembers it", async () => {
    const doFetch = org("https://www.example.org/");
    expect(await serverCookieDomain(noExplicit, "2027.example.org", doFetch)).toBe(".example.org");
    expect(await serverCookieDomain(noExplicit, "example.org", doFetch)).toBe(".example.org");
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it("an explicit domain needs no request to the suite", async () => {
    const doFetch = org("https://other.test");
    expect(await serverCookieDomain(config, "a.example.org", doFetch)).toBe(".example.org");
    expect(doFetch).not.toHaveBeenCalled();
  });

  it("host-only when the suite is unreachable, and it tries again next time", async () => {
    const down = vi.fn(async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect(await serverCookieDomain(noExplicit, "a.example.org", down)).toBeUndefined();
    expect(await serverCookieDomain(noExplicit, "a.example.org", org("https://example.org"))).toBe(".example.org");
  });
});
