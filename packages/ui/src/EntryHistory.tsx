"use client";

import { useId } from "react";
import type { EntryVersion } from "@conferencesuite/core/forms/history";
import type { SuiteConfig } from "@conferencesuite/core/types";
import { useEntryHistory } from "@conferencesuite/react/useEntryHistory";
import { ui } from "./classes";

/** An answer as plain text: a string as it is, a person or a list of entries joined. */
function show(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(show).filter(Boolean).join("; ");
  if (typeof value === "object") return Object.values(value).map(show).filter(Boolean).join(" ");
  return "";
}

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

function Answers({ version }: { version: EntryVersion }) {
  return (
    <>
      <dl className="grid gap-2">
        {version.data.map((a) => (
          <div key={a.id}>
            <dt className="text-sm font-medium">{a.title}</dt>
            <dd className="whitespace-pre-wrap break-words">{show(a.value) || "(left blank)"}</dd>
          </div>
        ))}
      </dl>
      {version.files.length > 0 && (
        <ul className="mt-2 grid gap-1">
          {version.files.map((f) => (
            <li key={f.slot}>
              <a className={ui.link} href={f.url} target="_blank" rel="noreferrer">
                {`File ${f.slot + 1}`}
                <span className="sr-only"> (version {version.version}, opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * The signed-in person's own entry on a form and every earlier version of it: when each was saved, the
 * answers, and the files that version held. Shows nothing for a guest (only an account has a history) and
 * nothing until there is an entry. Saving the form again adds a version; the suite keeps the earlier ones.
 */
export function EntryHistory({ config, formId, heading = "Your entry" }: { config: SuiteConfig; formId: string; heading?: string }) {
  const { load } = useEntryHistory(config, formId);
  const headingId = useId();

  if (load.status === "signed-out") return null;
  if (load.status === "loading") {
    return (
      <p role="status" className="text-sm">
        Loading your entry…
      </p>
    );
  }
  if (load.status === "error") {
    return (
      <p role="alert" className={ui.statusError}>
        {load.message}
      </p>
    );
  }
  const [current, ...earlier] = load.versions;
  if (!current) return null;

  return (
    <section aria-labelledby={headingId} className={ui.section}>
      <div className="card-body gap-3">
        <h2 id={headingId} className="text-lg font-semibold">
          {heading}
        </h2>
        <p className="text-sm">{`Version ${current.version}, saved ${when(current.saved_at)}`}</p>
        <Answers version={current} />
        {earlier.length > 0 && (
          <div className="grid gap-2">
            <h3 className="text-sm font-medium">Earlier versions</h3>
            {earlier.map((v) => (
              <details key={v.version} className="rounded-box border border-base-300 p-3">
                <summary className="cursor-pointer text-sm font-medium">{`Version ${v.version}, saved ${when(v.saved_at)}`}</summary>
                <div className="mt-2">
                  <Answers version={v} />
                </div>
              </details>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
