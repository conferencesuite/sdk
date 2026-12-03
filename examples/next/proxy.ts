import { createSuiteProxy } from "@conferencesuite/next/proxy";
import { suiteConfig } from "./suite.config";

// Keeps the session fresh on every page, and sends visitors away from /account.
export const proxy = createSuiteProxy(suiteConfig, { protect: { paths: ["/account"], redirectTo: "/" } });

// Next reads this at build time, so it has to be a literal here: every path except static files and images.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
