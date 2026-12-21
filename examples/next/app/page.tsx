import { RegistrationCta } from "@conferencesuite/ui/RegistrationCta";
import { ScheduleBadge } from "@conferencesuite/ui/ScheduleBadge";
import Link from "next/link";
import { KeyDate } from "../components/KeyDate";
import { suiteConfig } from "../suite.config";

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="text-4xl">Example conference</h1>
      <p>Every page here is one SDK component on a plain Next.js app.</p>
      <KeyDate />
      <RegistrationCta config={suiteConfig} />
      <p>
        <Link href="/schedule" className="link">
          The schedule
        </Link>{" "}
        <span className="badge badge-outline">
          <ScheduleBadge config={suiteConfig} />
        </span>
      </p>
    </div>
  );
}
