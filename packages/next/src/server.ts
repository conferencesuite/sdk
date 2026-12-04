import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { resolveOrg } from "@conferencesuite/core/org";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { cookies, headers } from "next/headers";
import { serverCookieDomain } from "./domain";

/**
 * The Supabase client for Server Components, Route Handlers and Server Actions: it reads the person's session from
 * the cookies the proxy keeps fresh, and sends the org header the suite's RLS needs.
 */
export async function createSuiteServerClient(rawConfig: SuiteConfig): Promise<SupabaseClient> {
  // The org's id and the Supabase details come from the suite (cached per server process, refreshed every ten minutes)
  const config = await resolveOrg(rawConfig);
  const cookieStore = await cookies();
  const h = await headers();
  const domain = serverCookieDomain(config, h.get("x-forwarded-host") ?? h.get("host"));

  return createServerClient(config.supabaseUrl, config.supabaseKey, {
    ...(domain ? { cookieOptions: { domain } } : {}),
    global: { headers: { org_id: config.orgId } },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, which cannot set cookies: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** The signed-in person, verified with Supabase (never trust an unverified cookie), or null. */
export async function getSuiteUser(config: SuiteConfig): Promise<User | null> {
  const supabase = await createSuiteServerClient(config);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}
