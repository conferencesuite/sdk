import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { resolveOrg } from "@conferencesuite/core/org";
import type { ResolvedConfig, SuiteConfig } from "@conferencesuite/core/types";
import { serverCookieDomain } from "./domain";

export type ProxyOptions = {
  /**
   * Paths that need a signed-in person. A request without one is redirected to `redirectTo` (default "/").
   * A path matches itself and everything under it: "/account" covers "/account/orders".
   */
  protect?: { paths: string[]; redirectTo?: string };
};

export function isProtected(pathname: string, paths: string[] | undefined): boolean {
  return !!paths?.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`));
}

function redirectAway(request: NextRequest, options: ProxyOptions): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = options.protect?.redirectTo ?? "/";
  url.search = "";
  return NextResponse.redirect(url);
}

/**
 * Refreshes the session on every request: reads the Supabase cookies, lets Supabase rotate the token, and writes any
 * new cookies to both the request (so Server Components see them) and the response (so the browser keeps them).
 * Uses the org's shared-cookie domain, so a person signed in on one of the org's sites is signed in on the others.
 */
export async function updateSession(request: NextRequest, rawConfig: SuiteConfig, options: ProxyOptions = {}): Promise<NextResponse> {
  let config: ResolvedConfig;
  try {
    config = await resolveOrg(rawConfig);
  } catch (error) {
    // The suite can't be reached (or the short name is wrong): public pages keep working without a session
    // refresh, and a protected path fails closed, as if nobody were signed in.
    console.error("[conferencesuite] could not resolve the organization:", error instanceof Error ? error.message : error);
    if (isProtected(request.nextUrl.pathname, options.protect?.paths)) return redirectAway(request, options);
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const domain = serverCookieDomain(config, request.headers.get("x-forwarded-host") ?? request.nextUrl.hostname);

  const supabase = createServerClient(config.supabaseUrl, config.supabaseKey, {
    ...(domain ? { cookieOptions: { domain } } : {}),
    // The suite's RLS reads the org from this header (same as the browser client)
    global: { headers: { org_id: config.orgId } },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Nothing may run between creating the client and getUser(): that call is what refreshes the session.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtected(request.nextUrl.pathname, options.protect?.paths)) return redirectAway(request, options);

  // Return this response as it is: it carries the refreshed cookies.
  return response;
}

/** `export const proxy = createSuiteProxy(suiteConfig, { protect: { paths: ["/account"] } })` in the app's proxy.ts. */
export function createSuiteProxy(config: SuiteConfig, options: ProxyOptions = {}) {
  return (request: NextRequest) => updateSession(request, config, options);
}
