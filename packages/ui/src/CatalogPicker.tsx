"use client";

import { RadioGroup } from "@ark-ui/react/radio-group";
import { useId, useState } from "react";
import { ADDON_CATEGORIES, type Catalog, type CatalogAddon, type CatalogTier, type Selection, addonEligible, selectedTierId, selectionLines } from "@conferencesuite/core/registration/catalog";
import { formatMoney } from "@conferencesuite/core/money";
import { ui } from "./classes";

type Props = {
  catalog: Catalog;
  selection: Selection;
  onChange: (next: Selection) => void;
  /** Add-ons only (someone already registered): no tier choice */
  addonsOnly?: boolean;
  /** Ask the suite for the hidden tiers a code unlocks; returns whether it unlocked anything */
  onApplyCode?: (code: string) => Promise<boolean>;
  locale?: string;
};

const money = (minor: number, currency: string, locale?: string) => formatMoney(minor, currency, locale) ?? "";

/**
 * What to register for: tiers (one), add-ons (quantities), an access code for hidden tiers, and the total.
 * Everything shown comes from the suite's catalog: sold-out and ineligible choices are marked, not hidden,
 * and the suite checks every choice again at checkout.
 */
/** Removes the aria-labelledby Zag adds to a radio's hidden input: its wrapping <label> is the name. */
const dropLabelledBy = (el: HTMLInputElement | null) => el?.removeAttribute("aria-labelledby");

export function CatalogPicker({ catalog, selection, onChange, addonsOnly = false, onApplyCode, locale }: Props) {
  const uid = useId();
  const tierId = selectedTierId(catalog, selection);
  const { lines, total, currency } = selectionLines(catalog, selection);
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeNote, setCodeNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [applying, setApplying] = useState(false);
  const [dropped, setDropped] = useState<string | null>(null);

  const pickTier = (offerId: string) => {
    const tier = catalog.tiers.find((t) => t.offers.some((o) => o.id === offerId));
    // Add-ons the new tier can't take are dropped, and the person is told
    const keep: Record<string, number> = {};
    const removed: string[] = [];
    for (const addon of catalog.addons) {
      for (const offer of addon.offers) {
        const qty = selection.addons[offer.id] ?? 0;
        if (qty <= 0) continue;
        if (addonEligible(addon, tier?.id ?? null)) keep[offer.id] = qty;
        else removed.push(addon.name);
      }
    }
    setDropped(removed.length ? `${removed.join(", ")} ${removed.length === 1 ? "isn't" : "aren't"} available with that registration and ${removed.length === 1 ? "was" : "were"} removed.` : null);
    onChange({ ...selection, tierOfferId: offerId, addons: keep });
  };

  const setQty = (addon: CatalogAddon, offerId: string, raw: number, max: number) => {
    const qty = Number.isFinite(raw) ? Math.max(0, Math.min(Math.floor(raw), max)) : 0;
    onChange({ ...selection, addons: { ...selection.addons, [offerId]: qty } });
    void addon;
  };

  async function apply() {
    if (!onApplyCode || !codeInput.trim()) return;
    setApplying(true);
    setCodeNote(null);
    try {
      const ok = await onApplyCode(codeInput.trim());
      onChange({ ...selection, code: ok ? codeInput.trim() : "" });
      setCodeNote(ok ? { ok: true, text: "Code accepted. The options it unlocks are shown." } : { ok: false, text: "That code didn't match. Check it and try again." });
    } catch {
      setCodeNote({ ok: false, text: "We couldn't check that code. Try again." });
    } finally {
      setApplying(false);
    }
  }

  const tierCard = (t: CatalogTier) => {
    const soldOut = t.remaining !== null && t.remaining <= 0;
    return t.offers.map((o) => {
      const gone = soldOut || (o.remaining !== null && o.remaining <= 0);
      return (
        <RadioGroup.Item key={o.id} value={o.id} disabled={gone} className={`${ui.radioItem} ${gone ? "opacity-70" : ""}`}>
          <RadioGroup.ItemControl className={ui.radioDot} />
          <RadioGroup.ItemText className="flex flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium">{o.label ? `${t.name} · ${o.label}` : t.name}</span>
              <span className="font-semibold">{o.amount === 0 ? "Free" : money(o.amount, o.currency, locale)}</span>
            </span>
            {t.description && <span className="text-sm text-base-content/80">{t.description}</span>}
            {gone && <span className="badge badge-neutral mt-1 w-fit">Sold out</span>}
            {!gone && t.remaining !== null && t.remaining <= 10 && <span className="text-sm">{t.remaining} left</span>}
          </RadioGroup.ItemText>
          {/* The wrapping <label> already names the input; Zag's extra aria-labelledby crashes Firefox under axe (see above). */}
          <RadioGroup.ItemHiddenInput ref={dropLabelledBy} />
        </RadioGroup.Item>
      );
    });
  };

  const addonsByCategory = ADDON_CATEGORIES.map((c) => ({ ...c, items: catalog.addons.filter((a) => a.category === c.value) })).filter((c) => c.items.length > 0);

  return (
    <div className="flex flex-col gap-5">
      {!addonsOnly && (
        <RadioGroup.Root
          value={selection.tierOfferId ?? ""}
          onValueChange={(e) => e.value && pickTier(e.value)}
          className="flex flex-col gap-2"
          aria-label="Choose your registration"
        >
          {/* A plain element, not RadioGroup.Label: that part makes Zag name the group with aria-labelledby, which crashes
              Firefox's content process when axe inspects the page (see ProposalForm); aria-label carries the same text. */}
          <span className={ui.label} aria-hidden="true">
            Choose your registration
          </span>
          {catalog.tiers.flatMap(tierCard)}
        </RadioGroup.Root>
      )}

      {!addonsOnly && onApplyCode && (
        <div>
          {!codeOpen ? (
            <button type="button" className={ui.link} onClick={() => setCodeOpen(true)}>
              Have an access code?
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor={`${uid}-code`} className={ui.label}>
                Access code
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id={`${uid}-code`}
                  className={`${ui.input} max-w-xs`}
                  value={codeInput}
                  autoComplete="off"
                  onChange={(e) => setCodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void apply();
                    }
                  }}
                />
                <button type="button" className="btn btn-outline" disabled={applying || !codeInput.trim()} onClick={() => void apply()}>
                  {applying && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                  Apply
                </button>
              </div>
              <p role="status" aria-live="polite" className={codeNote && !codeNote.ok ? ui.fieldError : "text-sm"}>
                {codeNote?.text}
              </p>
            </div>
          )}
        </div>
      )}

      {addonsByCategory.length > 0 && (
        <div className="flex flex-col gap-4">
          {addonsByCategory.map((c) => (
            <fieldset key={c.value} className={ui.fieldset}>
              <legend className={ui.legend}>{c.label}</legend>
              {c.items.map((a) => {
                // Without a tier choice the person's tier isn't known here (a guest): the suite checks it
                const eligible = addonsOnly || addonEligible(a, tierId);
                const needsTier = !addonsOnly && a.requiresRegistration && !tierId;
                return a.offers.map((o) => {
                  const cap = a.remaining === null && o.remaining === null ? a.maxPerPerson : Math.min(a.maxPerPerson, a.remaining ?? Infinity, o.remaining ?? Infinity);
                  const gone = cap <= 0;
                  const disabled = gone || !eligible || needsTier;
                  const id = `${uid}-${o.id}`;
                  return (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <label htmlFor={id} className="font-medium">
                          {o.label ? `${a.name} · ${o.label}` : a.name}
                        </label>
                        <p className="text-sm text-base-content/80">
                          {money(o.amount, o.currency, locale)} each
                          {a.maxPerPerson > 1 ? ` · up to ${a.maxPerPerson} per person` : ""}
                          {gone ? " · Sold out" : !eligible ? " · Not available with this registration" : needsTier ? " · Choose a registration first" : ""}
                        </p>
                        {a.description && <p className="text-sm text-base-content/80">{a.description}</p>}
                      </div>
                      <input
                        id={id}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={Number.isFinite(cap) ? cap : undefined}
                        className={`${ui.input} w-24`}
                        aria-label={`Quantity for ${a.name}`}
                        disabled={disabled}
                        value={selection.addons[o.id] ?? 0}
                        onChange={(e) => setQty(a, o.id, Number(e.target.value), Number.isFinite(cap) ? cap : 99)}
                      />
                    </div>
                  );
                });
              })}
            </fieldset>
          ))}
        </div>
      )}

      <p role="status" aria-live="polite" className="text-sm">
        {dropped}
      </p>

      <div className="rounded-box border border-base-300 bg-base-200/60 p-4" aria-live="polite">
        <p className="sr-only">Your selection</p>
        {lines.length === 0 ? (
          <p className="text-sm">{addonsOnly ? "Choose an add-on to continue." : "Choose a registration option to continue."}</p>
        ) : (
          <>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {lines.map((l) => (
                <li key={l.key} className="flex justify-between gap-4">
                  <span>
                    {l.name}
                    {l.quantity > 1 ? ` × ${l.quantity}` : ""}
                  </span>
                  <span>{l.amount === 0 ? "Free" : money(l.amount, l.currency, locale)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex justify-between border-t border-base-300 pt-2 font-semibold">
              <span>Total</span>
              <span>{total === 0 ? "Free" : money(total, currency, locale)}</span>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
