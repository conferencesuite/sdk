import { getSuiteUser } from "@conferencesuite/next/server";
import type { Metadata } from "next";
import { suiteConfig } from "../../suite.config";

export const metadata: Metadata = { title: "Account" };
export const dynamic = "force-dynamic";

/** A Server Component that knows who is signed in: the proxy has already refreshed the session. */
export default async function Page() {
  const user = await getSuiteUser(suiteConfig);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl">Account</h1>
      <p>Signed in as {user?.email ?? "nobody"}.</p>
    </div>
  );
}
