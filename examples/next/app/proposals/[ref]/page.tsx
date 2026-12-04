import { ProposalForm } from "@conferencesuite/ui/ProposalForm";
import type { Metadata } from "next";
import { suiteConfig } from "../../../suite.config";

export const metadata: Metadata = { title: "Proposals" };

/**
 * The same form, named by its short name in the URL (`/proposals/call-for-papers`) instead of its id. The SDK asks the
 * suite for it by that name and uses the id the suite returns for everything after, so a later rename breaks nothing.
 */
export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl">Submit a proposal</h1>
      <div id="submit">
        <ProposalForm config={suiteConfig} formId={ref} fallbackUrl={`${suiteConfig.suiteUrl}/form/${encodeURIComponent(ref)}`} />
      </div>
    </div>
  );
}
