import type { FormField } from "../registration/types";

/** `GET /api/form?id&org_id` for a public form. Never includes member data. */
export type PublicForm = {
  id: string;
  /** The form's current short name (it can change; hold on to `id`) */
  short_name?: string;
  org_id: string;
  type: "abstract" | "session" | "general" | "registration";
  meta: { title: string; description?: string; public?: boolean };
  schema: FormField[] | null;
  /** On: each submit adds an entry. Off: submitting again replaces the person's entry. */
  allow_multiple?: boolean;
};
