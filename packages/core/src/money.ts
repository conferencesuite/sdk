// Copied from the suite (src/lib/money.ts); the SDK will ship the one copy.
import { MIN_AMOUNT, THREE_DECIMAL, WHOLE_TWO_DECIMAL, ZERO_DECIMAL } from "./currencies";

/**
 * Money in Stripe's minor units, for every currency Stripe charges in.
 *
 * Stripe amounts are integers whose unit depends on the currency: 5000 is $50.00
 * but ¥5,000, and 1230 is 1.230 KWD. Never divide or multiply by 100 by hand;
 * use these. Formatting follows the reader's locale and the currency's own
 * digits (Intl), so ISK shows no decimals even though Stripe writes it with two.
 *
 * Dependency-free: shared by the suite, the edge functions (a checked copy) and
 * the SDK.
 */

const norm = (currency: string) => currency.toLowerCase();

/** Minor-unit digits in Stripe's API: 0 (JPY), 3 (KWD) or 2. */
export function exponent(currency: string): 0 | 2 | 3 {
  const c = norm(currency);
  if (ZERO_DECIMAL.has(c)) return 0;
  if (THREE_DECIMAL.has(c)) return 3;
  return 2;
}

/** The multiple an amount must be: 10 for three-decimal, 100 for ISK/UGX, else 1. */
export function amountStep(currency: string): 1 | 10 | 100 {
  const c = norm(currency);
  if (THREE_DECIMAL.has(c)) return 10;
  if (WHOLE_TWO_DECIMAL.has(c)) return 100;
  return 1;
}

/** Decimals a person may type when entering a price (JPY 0, ISK 0, KWD 2, USD 2). */
export function inputDecimals(currency: string): number {
  return Math.max(0, exponent(currency) - Math.log10(amountStep(currency)));
}

/** 12.5 USD -> 1250; 5000 JPY -> 5000; 1.23 KWD -> 1230. */
export function toMinor(major: number, currency: string): number {
  const step = amountStep(currency);
  const minor = Math.round(major * 10 ** exponent(currency));
  return Math.round(minor / step) * step;
}

/** 1250 USD -> 12.5; 5000 JPY -> 5000. */
export function fromMinor(minor: number, currency: string): number {
  return minor / 10 ** exponent(currency);
}

/** Stripe's minimum charge in this currency (minor units), when Stripe lists one. */
export function minimumAmount(currency: string): number | null {
  return MIN_AMOUNT[norm(currency)] ?? null;
}

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, locale?: string): Intl.NumberFormat {
  const key = `${locale ?? ""}|${currency}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { style: "currency", currency: currency.toUpperCase() });
    formatters.set(key, f);
  }
  return f;
}

/** 5000 + "jpy" -> "¥5,000"; 2500 + "usd" -> "$25.00"; null when there is no amount. */
export function formatMoney(
  minor: number | null | undefined,
  currency: string | null | undefined,
  locale?: string,
): string | null {
  if (minor == null || !currency) return null;
  try {
    return formatter(currency, locale).format(fromMinor(minor, currency));
  } catch {
    // An unknown code (Intl throws): still say something true
    return `${fromMinor(minor, currency)} ${currency.toUpperCase()}`;
  }
}

/** The symbol a price input should show for this currency ("$", "¥", "KWD"). */
export function currencySymbol(currency: string, locale?: string): string {
  try {
    return (
      formatter(currency, locale)
        .formatToParts(0)
        .find((p) => p.type === "currency")?.value ?? currency.toUpperCase()
    );
  } catch {
    return currency.toUpperCase();
  }
}

/** "Japanese Yen" (in the reader's language), or the code. */
export function currencyName(currency: string, locale?: string): string {
  try {
    return (
      new Intl.DisplayNames(locale ? [locale] : undefined, { type: "currency" }).of(currency.toUpperCase()) ??
      currency.toUpperCase()
    );
  } catch {
    return currency.toUpperCase();
  }
}
