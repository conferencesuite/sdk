/**
 * Organization-defined registration tiers and add-ons, as `GET /api/registration/catalog` returns them.
 * The rules (windows, caps, codes, eligibility) are the suite's database's: nothing here decides who
 * may buy what, it only shapes the answer and prices a selection for display (Stripe charges the price).
 */

import type { PaymentRules } from "./types";

export type AddonCategory = "excursion" | "food" | "transport" | "workshop" | "merchandise" | "other";

export const ADDON_CATEGORIES: { value: AddonCategory; label: string }[] = [
  { value: "excursion", label: "Excursions" },
  { value: "food", label: "Food" },
  { value: "transport", label: "Transport" },
  { value: "workshop", label: "Workshops" },
  { value: "merchandise", label: "Merchandise" },
  { value: "other", label: "Other" },
];

export type CatalogOffer = {
  id: string;
  label: string;
  /** Minor units of the currency */
  amount: number;
  currency: string;
  startsAt: string | null;
  endsAt: string | null;
  /** Places left on this offer; null when uncapped */
  remaining: number | null;
};

export type CatalogTier = {
  id: string;
  name: string;
  description: string;
  hidden: boolean;
  remaining: number | null;
  offers: CatalogOffer[];
};

export type CatalogAddon = {
  id: string;
  category: AddonCategory;
  name: string;
  description: string;
  maxPerPerson: number;
  requiresRegistration: boolean;
  eligibleTierIds: string[] | null;
  remaining: number | null;
  offers: CatalogOffer[];
};

export type RegistrationWindow = { startDate: string | null; endDate: string | null; windowOpen: boolean };

export type Catalog = {
  currency: string;
  registration: RegistrationWindow;
  subscriptionActive: boolean;
  /** What an embedded checkout needs: the account to charge on and the platform's publishable key */
  stripeAccount: string | null;
  publishableKey: string | null;
  /** Present when a code was sent: whether it unlocked anything */
  codeValid?: boolean;
  tiers: CatalogTier[];
  addons: CatalogAddon[];
};

/** What someone picked: one tier offer, add-on offers with quantities, and the access code they used. */
export type Selection = {
  tierOfferId: string | null;
  addons: Record<string, number>;
  code: string;
};

export const emptySelection = (): Selection => ({ tierOfferId: null, addons: {}, code: "" });

/** The lines and total of a selection, priced from the catalog. */
export function selectionLines(catalog: Catalog | null | undefined, sel: Selection) {
  const lines: { key: string; name: string; quantity: number; amount: number; currency: string }[] = [];
  if (!catalog) return { lines, total: 0, currency: "" };
  for (const tier of catalog.tiers) {
    const offer = tier.offers.find((o) => o.id === sel.tierOfferId);
    if (offer) {
      lines.push({ key: offer.id, name: offer.label ? `${tier.name} · ${offer.label}` : tier.name, quantity: 1, amount: offer.amount, currency: offer.currency });
    }
  }
  for (const addon of catalog.addons) {
    for (const offer of addon.offers) {
      const qty = sel.addons[offer.id] ?? 0;
      if (qty > 0) {
        lines.push({ key: offer.id, name: offer.label ? `${addon.name} · ${offer.label}` : addon.name, quantity: qty, amount: offer.amount * qty, currency: offer.currency });
      }
    }
  }
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0), currency: lines[0]?.currency ?? catalog.currency };
}

/** The catalog as one form's payment field offers it (display only: the suite checks the same rules). */
export function catalogForField(catalog: Catalog, rules: PaymentRules): Catalog {
  const only = rules.addonIds?.length ? new Set(rules.addonIds) : null;
  const max = rules.maxPerAddon;
  return {
    ...catalog,
    tiers: rules.sells === "addons" ? [] : catalog.tiers,
    addons:
      rules.sells === "registration"
        ? []
        : catalog.addons
            .filter((a) => !only || only.has(a.id))
            .map((a) => (max ? { ...a, maxPerPerson: Math.min(a.maxPerPerson, max) } : a)),
  };
}

/** The tier a selection is for (add-on eligibility depends on it). */
export const selectedTierId = (catalog: Catalog | null | undefined, sel: Selection): string | null =>
  catalog?.tiers.find((t) => t.offers.some((o) => o.id === sel.tierOfferId))?.id ?? null;

/** May this tier take the add-on? (null eligibility: every tier). */
export const addonEligible = (addon: CatalogAddon, tierId: string | null) =>
  !addon.eligibleTierIds || (tierId !== null && addon.eligibleTierIds.includes(tierId));

/** The selection as `form-checkout`'s body fields. */
export const selectionBody = (sel: Selection) => ({
  ...(sel.tierOfferId ? { tier_offer_id: sel.tierOfferId } : {}),
  addons: Object.entries(sel.addons)
    .filter(([, q]) => q > 0)
    .map(([offer_id, quantity]) => ({ offer_id, quantity })),
  ...(sel.code.trim() ? { code: sel.code.trim() } : {}),
});

/** The tier of a selection, or "nothing" so a caller can tell an empty cart from a chosen one. */
export const hasSelection = (sel: Selection) => !!sel.tierOfferId || Object.values(sel.addons).some((q) => q > 0);
