// Copied from the suite (src/lib/names.ts); the SDK will ship the one copy.
/**
 * Length rules for people's names and institutions, in any script. Counted in
 * characters (code points), not UTF-16 units, after trimming.
 *
 * - A name needs one character: 林, 健 and the Korean surname 오 are whole names.
 * - An institution needs 3 characters, or 2 in Chinese, Japanese or Korean, where
 *   2 is already a full name (東大, 京大, 서울대 is 3).
 *
 * Dependency-free, shared with the SDK.
 */

/** Scripts where one character carries a syllable or a word. */
const DENSE_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

const length = (value: string) => [...value.trim()].length;

export const NAME_MESSAGE = "Enter a name";
export const INSTITUTION_MESSAGE =
  "Enter your institution (at least 3 characters, or 2 in Chinese, Japanese or Korean)";

export function nameOk(value: string | null | undefined): boolean {
  return length(value ?? "") >= 1;
}

export function institutionOk(value: string | null | undefined): boolean {
  const v = (value ?? "").trim();
  return length(v) >= (DENSE_SCRIPT.test(v) ? 2 : 3);
}

/** antd Form.Item rule for an institution field. */
export const institutionRule = {
  validator: (_: unknown, value: string | undefined) =>
    !value || institutionOk(value) ? Promise.resolve() : Promise.reject(INSTITUTION_MESSAGE),
};
