import { ProposalForm } from "@conferencesuite/ui/ProposalForm";
import type { Metadata } from "next";
import { proposalFormId, suiteConfig } from "../../suite.config";

export const metadata: Metadata = { title: "Proposals" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl">Submit a proposal</h1>
      <div id="submit">
        <ProposalForm config={suiteConfig} formId={proposalFormId} fallbackUrl={`${suiteConfig.suiteUrl}/form/${proposalFormId}`} />
      </div>
    </div>
  );
}
