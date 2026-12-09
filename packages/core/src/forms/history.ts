import { SuiteError } from "../errors";
import type { ResolvedConfig } from "../types";
import { type Deps, call } from "./api";

/** One saved version of an entry. */
export type EntryVersion = {
  /** 1 for the first save, +1 each time the answers changed */
  version: number;
  /** True for the latest version (always the first in the list) */
  current: boolean;
  /** The answers as saved: `{ id, title, value }` per field, the shape `submitForm` sends */
  data: { id: string; title: string; value: unknown }[];
  saved_at: string;
  /** Download links (valid an hour) for the files this version held, by file-field slot */
  files: { slot: number; url: string }[];
};

/**
 * `GET /api/form/history`: every version of the signed-in person's own entry on a form, newest first. `form` is
 * the form's id or short name. Resolves to an empty list when they have no entry yet. Needs a signed-in person
 * (`deps.token`): a guest has no account, so no history; the suite answers 401 and this throws `SuiteError`.
 */
export async function getEntryHistory(config: ResolvedConfig, form: string, deps: Deps = {}): Promise<EntryVersion[]> {
  const qs = new URLSearchParams({ form, org_id: config.orgId });
  try {
    const res = await call(`${config.suiteUrl}/api/form/history?${qs}`, {}, deps);
    return ((await res.json()) as { versions?: EntryVersion[] }).versions ?? [];
  } catch (e) {
    // No entry (or no such form) yet is an empty history, not a failure
    if (e instanceof SuiteError && e.status === 404) return [];
    throw e;
  }
}
