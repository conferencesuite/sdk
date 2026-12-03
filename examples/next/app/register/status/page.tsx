import { PaymentStatus } from "@conferencesuite/ui/PaymentStatus";
import type { Metadata } from "next";
import { suiteConfig } from "../../../suite.config";

export const metadata: Metadata = { title: "Registration status" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { session_id } = await searchParams;
  const sessionId = typeof session_id === "string" ? session_id : null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl">Registration status</h1>
      <PaymentStatus config={suiteConfig} sessionId={sessionId} />
    </div>
  );
}
