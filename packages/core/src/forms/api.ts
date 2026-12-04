import { SuiteError, toSuiteError } from "../errors";
import type { ResolvedConfig } from "../types";
import type { Details } from "../registration/types";
import type { PublicForm } from "./types";

type Fetch = typeof fetch;
export type Deps = { fetch?: Fetch; token?: string | null };

export async function call(url: string, init: RequestInit, deps: Deps): Promise<Response> {
  const headers = new Headers(init.headers);
  // A Bearer token makes the suite treat the caller as the signed-in member
  if (deps.token) headers.set("Authorization", `Bearer ${deps.token}`);
  let res: Response;
  try {
    res = await (deps.fetch ?? fetch)(url, { ...init, headers });
  } catch {
    throw new SuiteError("We could not reach the server.", "network");
  }
  if (!res.ok) throw await toSuiteError(res);
  return res;
}

/**
 * `GET /api/form?id&org_id`: the public form's fields (no member data). `form` is the form's id (UUID) or its
 * short name; the suite resolves a short name (current or an old one) inside the org. Keep the returned `id`
 * and use it from here on, so a later rename cannot break an open page.
 */
export async function getPublicForm(
  config: ResolvedConfig,
  form: string,
  deps: Deps = {},
): Promise<PublicForm> {
  const qs = new URLSearchParams({ id: form, org_id: config.orgId });
  const res = await call(`${config.suiteUrl}/api/form?${qs}`, {}, deps);
  return (await res.json()) as PublicForm;
}

/** `PATCH /api/form`: submit a filled form (registration, proposals, any public form). Guests send `user_json`; a signed-in member sends only a Bearer token. */
export async function submitForm(
  config: ResolvedConfig,
  input: {
    /** The form's id or short name (the suite resolves a short name with `org_id`, which is always sent) */
    formId: string;
    data: { id: string; title: string; value: unknown }[];
    /** Omit when signed in */
    guest?: Details;
  },
  deps: Deps = {},
): Promise<{ id?: string; updated_at?: string }> {
  const { guest } = input;
  const res = await call(
    `${config.suiteUrl}/api/form`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: input.formId,
        data: input.data,
        org_id: config.orgId,
        ...(guest && !deps.token
          ? {
              user_json: {
                fname: guest.fname,
                lname: guest.lname,
                email: guest.email,
                institution: guest.institution,
              },
            }
          : {}),
      }),
    },
    deps,
  );
  return (await res.json()) as { id?: string; updated_at?: string };
}
