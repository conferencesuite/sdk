import type { User } from "@supabase/supabase-js";
import { type AuthService, createAuthService } from "@conferencesuite/core/auth/service";
import { createSuiteSession } from "@conferencesuite/core/auth/session";
import type { ResolvedConfig } from "@conferencesuite/core/types";

/** What the elements on one page share for one organization: one Supabase client, so signing in on one is seen by all. */
export type ElementSession = {
  supabase: ReturnType<typeof createSuiteSession>["supabase"];
  service: AuthService;
  /** The signed-in person's access token, or null for a guest. */
  token: () => Promise<string | null>;
  /** The current user (null for a guest). */
  user: () => Promise<User | null>;
};

const sessions = new Map<string, ElementSession>();

/** One session per organization and suite on the page (the elements ask for it by their resolved config). */
export function getElementSession(config: ResolvedConfig): ElementSession {
  const key = `${config.suiteUrl}|${config.orgId}`;
  const found = sessions.get(key);
  if (found) return found;
  {
    const base = createSuiteSession(config);
    const service = createAuthService(config, { supabase: base.supabase, ensureCookieDomain: base.ensureCookieDomain });
    const s: ElementSession = {
      supabase: base.supabase,
      service,
      token: async () => (await base.supabase.auth.getSession()).data.session?.access_token ?? null,
      user: () => service.getUser(),
    };
    sessions.set(key, s);
    return s;
  }
}
