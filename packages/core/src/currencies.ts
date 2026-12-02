// Copied from the suite (src/lib/currencies.ts); the SDK will ship the one copy.
/**
 * Display copy of `public.currency` (supabase/migrations/20261129032426_currencies.sql):
 * the browser needs a currency's exponent to format or read an amount before any
 * request. The database stays the authority (price_amount_guard); a unit test
 * fails if this drifts from the migration. Dependency-free so the SDK and the
 * edge functions can share it.
 */

/** Every currency Stripe can charge in (lowercase ISO 4217). */
export const CURRENCIES = [
  "aed", "afn", "all", "amd", "ang", "aoa", "ars", "aud", "awg", "azn",
  "bam", "bbd", "bdt", "bhd", "bif", "bmd", "bnd", "bob", "brl", "bsd",
  "btn", "bwp", "byn", "bzd", "cad", "cdf", "chf", "clp", "cny", "cop",
  "crc", "cve", "czk", "djf", "dkk", "dop", "dzd", "egp", "etb", "eur",
  "fjd", "fkp", "gbp", "gel", "ghs", "gip", "gmd", "gnf", "gtq", "gyd",
  "hkd", "hnl", "htg", "huf", "idr", "ils", "inr", "isk", "jmd", "jod",
  "jpy", "kes", "kgs", "khr", "kmf", "krw", "kwd", "kyd", "kzt", "lak",
  "lbp", "lkr", "lrd", "lsl", "mad", "mdl", "mga", "mkd", "mmk", "mnt",
  "mop", "mur", "mvr", "mwk", "mxn", "myr", "mzn", "nad", "ngn", "nio",
  "nok", "npr", "nzd", "omr", "pab", "pen", "pgk", "php", "pkr", "pln",
  "pyg", "qar", "ron", "rsd", "rub", "rwf", "sar", "sbd", "scr", "sek",
  "sgd", "shp", "sle", "sos", "srd", "std", "szl", "thb", "tjs", "tnd",
  "top", "try", "ttd", "twd", "tzs", "uah", "ugx", "usd", "uyu", "uzs",
  "vnd", "vuv", "wst", "xaf", "xcd", "xcg", "xof", "xpf", "yer", "zar",
  "zmw",
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number];

/** Amounts are whole units: 5000 is ¥5,000. */
export const ZERO_DECIMAL: ReadonlySet<string> = new Set([
  "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "vnd", "vuv", "xaf", "xof", "xpf",
]);

/** Three minor-unit digits, and the last must be 0 (1.230 KWD is 1230). */
export const THREE_DECIMAL: ReadonlySet<string> = new Set(["bhd", "jod", "kwd", "omr", "tnd"]);

/** Written with two decimals that must be 00 (5 ISK is 500). */
export const WHOLE_TWO_DECIMAL: ReadonlySet<string> = new Set(["isk", "ugx"]);

/** Stripe's minimum charge, in minor units, where Stripe lists one. */
export const MIN_AMOUNT: Readonly<Record<string, number>> = {
  usd: 50, aed: 200, ars: 50, aud: 50, brl: 50, cad: 50, chf: 50, cop: 50, czk: 1500,
  dkk: 250, eur: 50, gbp: 30, hkd: 400, huf: 17500, idr: 50, ils: 50, inr: 50, jpy: 50,
  krw: 50, mxn: 1000, myr: 200, nok: 300, nzd: 50, php: 50, pln: 200, ron: 200, rub: 50,
  sek: 300, sgd: 50, thb: 1000, zar: 50,
};

export const isCurrency = (code: string): code is CurrencyCode =>
  (CURRENCIES as readonly string[]).includes(code.toLowerCase());
