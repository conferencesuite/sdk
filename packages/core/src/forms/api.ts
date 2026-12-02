import { SuiteError, toSuiteError } from "../errors";
import type { SuiteConfig } from "../types";
import type { Details } from "../registration/types";
import type { PublicForm } from "./types";

type Fetch = typeof fetch;
export type Deps = { fetch?: Fetch; token?: string | null };

async function call(url: string, init: RequestInit, deps: Deps): Promise<Response> {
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

/** `GET /api/form?id&org_id`: the public form's fields (no member data). */
export async function getPublicForm(
  config: SuiteConfig,
  formId: string,
  deps: Deps = {},
): Promise<PublicForm> {
  const res = await call(`${config.suiteUrl}/api/form?id=${formId}&org_id=${config.orgId}`, {}, deps);
  return (await res.json()) as PublicForm;
}

/** `PATCH /api/form`: submit a filled form (registration, proposals, any public form). Guests send `user_json`; a signed-in member sends only a Bearer token. */
export async function submitForm(
  config: SuiteConfig,
  input: {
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
                role: guest.role,
              },
            }
          : {}),
      }),
    },
    deps,
  );
  return (await res.json()) as { id?: string; updated_at?: string };
}
