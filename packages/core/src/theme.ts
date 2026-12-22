const HEX = /^#[0-9a-fA-F]{6}$/;
const get = (theme: Record<string, unknown> | undefined, k: string) => {
  const v = theme?.[k];
  return typeof v === "string" && HEX.test(v) ? v : null;
};

/** `accent`: the org's accent colour and the text on it. `full`: its page, card and text colours too. */
export type OrgThemeMode = "accent" | "full";

/**
 * The org's theme (as the suite stores it: `bg`, `fg`, `surface`, `accent`, `accent_fg`) as daisyUI colour variables, or
 * `{}` when the org has none. Setting them on an element recolours every SDK component under it (buttons, links,
 * focus rings, toggles), because the components paint with daisyUI's `primary` and `base` colours.
 *
 * The suite only stores a theme that meets WCAG AA, but a value from the network is still checked here: only a
 * `#rrggbb` is ever written into a style, and an incomplete theme is ignored whole.
 */
export function orgThemeVars(theme: Record<string, unknown> | undefined, mode: OrgThemeMode = "accent"): Record<string, string> {
  const accent = get(theme, "accent");
  const accentFg = get(theme, "accent_fg");
  if (!accent || !accentFg) return {};
  const vars: Record<string, string> = { "--color-primary": accent, "--color-primary-content": accentFg };
  if (mode === "full") {
    const [bg, fg, surface] = [get(theme, "bg"), get(theme, "fg"), get(theme, "surface")];
    if (!bg || !fg || !surface) return {};
    Object.assign(vars, { "--color-base-100": surface, "--color-base-200": bg, "--color-base-300": bg, "--color-base-content": fg });
  }
  return vars;
}
