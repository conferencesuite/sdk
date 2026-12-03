import { RegistrationForm } from "@conferencesuite/ui/RegistrationForm";
import type { Metadata } from "next";
import { suiteConfig } from "../../suite.config";

export const metadata: Metadata = { title: "Registration" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl">Registration</h1>
      <RegistrationForm config={suiteConfig} />
    </div>
  );
}
