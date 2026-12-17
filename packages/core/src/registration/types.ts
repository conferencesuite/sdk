/**
 * What the SDK needs to render a suite registration form and take payment.
 * The rules (window, limits, "already paid") are decided by the suite's database;
 * nothing here recomputes them. Field types mirror the suite's `form-schema.ts`
 * (the subset a public form uses).
 */

import type { PublicForm } from "../forms/types";

/** Answers to a person field. */
export type PersonValue = {
  fname: string;
  lname: string;
  email: string;
  affiliation: string;
  title?: string;
  department?: string;
  urls?: string[];
  custom?: Record<string, string>;
};
export type FieldValue = string | PersonValue | Array<string | PersonValue>;

type Base = { id: string; title: string; description: string; required: boolean };
type Repeat = { repeatable?: boolean; minItems?: number; maxItems?: number; itemLabel?: string };
type Limits = { maxLength?: number; maxWords?: number };

export type FormField = (
  | (Base & { type: "text"; inputType?: "text" | "email" | "url" | "number" | "uuid"; placeholder?: string })
  | (Base & { type: "textarea"; placeholder?: string })
  | (Base & { type: "select"; helperText?: string; items: { key: string; label?: unknown }[] })
  | (Base & {
      type: "person";
      extras?: { email?: boolean; title?: boolean; department?: boolean; urls?: boolean };
      customFields?: { id: string; label: string }[];
    })
  | (Base & { type: "dropzone"; helperText?: string })
  | (Base & { type: "payment" } & PaymentRules)
) &
  Repeat &
  Limits;

/**
 * What a registration form's payment field sells (set in the suite's form builder). Absent: tiers and every
 * add-on. The suite's database enforces these at checkout.
 */
export type PaymentRules = {
  sells?: "all" | "registration" | "addons";
  /** Only these add-ons (empty or unset: every add-on) */
  addonIds?: string[];
  /** The most of each add-on in one purchase */
  maxPerAddon?: number;
};

/** Kept under its old name for registration code; see `core/forms/types`. */
export type RegistrationFormSchema = PublicForm;

export type { Catalog, CatalogAddon, CatalogOffer, CatalogTier, RegistrationWindow, Selection } from "./catalog";

/** Who is registering. Members' profile is prefilled from their member row. */
export type Details = {
  fname: string;
  lname: string;
  email: string;
  institution: string;
};

export type RegistrationStatus = "paid" | "pending" | "failed" | "refunded" | "partially_refunded" | "comp";

/**
 * What the signed-in person is to this org (the suite's `my_membership` function): permission, and this
 * conference's registration (tier, state, add-ons). Read these; never work out "paid" from dates.
 */
export type Membership = {
  /** admin | member: a permission, not what someone registered as */
  access: "admin" | "member";
  paid_this_cycle: boolean;
  registration_open: boolean;
  /** Has registered for any conference of this org (recordings stay open to them) */
  ever_registered: boolean;
  registration_id: string | null;
  tier_id: string | null;
  tier_name: string | null;
  registration_status: RegistrationStatus | null;
  addons: { addonId: string; name: string; quantity: number }[];
};

export type CheckoutStatus = {
  status: "open" | "complete" | "expired" | null;
  payment_status: "paid" | "unpaid" | "no_payment_required" | null;
  customer_email: string | null;
};
