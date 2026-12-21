import { EntryHistory } from "@conferencesuite/ui/EntryHistory";
import type { Metadata } from "next";
import { proposalFormId, suiteConfig } from "../../suite.config";

export const metadata: Metadata = { title: "Your proposal" };

/** The signed-in person's own entry on the proposals form, with every earlier version. A guest sees nothing here. */
export default function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl">Your proposal</h1>
      <EntryHistory config={suiteConfig} formId={proposalFormId} heading="Your entry" />
    </div>
  );
}
