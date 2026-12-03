import { SchedulePage } from "@conferencesuite/ui/SchedulePage";
import type { Metadata } from "next";
import { suiteConfig } from "../../suite.config";

export const metadata: Metadata = { title: "Schedule" };

export default function Page() {
  return (
    <>
      <h1 className="text-4xl print:hidden">Schedule</h1>
      <SchedulePage config={suiteConfig} />
    </>
  );
}
