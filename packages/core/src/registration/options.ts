import type { Catalog } from "./catalog";

export type RegistrationState =
  | { kind: "open" }
  | { kind: "opens_soon"; startDate: string | null }
  | { kind: "closed" }
  /** Plan inactive, no Stripe account, or nothing on sale */
  | { kind: "unavailable" };

/**
 * Can people register? `windowOpen`, `subscriptionActive` and what is on sale come from the suite's
 * database; this only picks the wording. `today` is used for the label alone
 * ("opens soon" vs "closed"), never to decide whether registration is open.
 */
export function registrationState(
  catalog: Catalog,
  today: string = new Date().toISOString().slice(0, 10),
): RegistrationState {
  if (catalog.subscriptionActive === false || !catalog.stripeAccount) return { kind: "unavailable" };
  if (!catalog.registration.windowOpen) {
    const start = catalog.registration.startDate;
    return start && today < start ? { kind: "opens_soon", startDate: start } : { kind: "closed" };
  }
  // Open with nothing on sale (every tier hidden or sold out, none defined) is not "open"
  return catalog.tiers.length > 0 || catalog.addons.length > 0 ? { kind: "open" } : { kind: "unavailable" };
}

/** "January 8, 2027" from a YYYY-MM-DD (no time zone shifts). */
export function formatDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}
