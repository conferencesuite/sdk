import { describe, expect, it } from "vitest";
import { orgThemeVars } from "../theme";

const theme = { bg: "#fafaf9", fg: "#1c1917", surface: "#f0fdf4", accent: "#1d4ed8", accent_fg: "#ffffff", preset: "Ocean" };

describe("orgThemeVars", () => {
  it("maps the accent onto daisyUI's primary colours", () => {
    expect(orgThemeVars(theme)).toEqual({ "--color-primary": "#1d4ed8", "--color-primary-content": "#ffffff" });
  });
  it("full mode takes the page, card and text colours too", () => {
    expect(orgThemeVars(theme, "full")).toMatchObject({ "--color-base-100": "#f0fdf4", "--color-base-200": "#fafaf9", "--color-base-content": "#1c1917" });
  });
  it("is empty for an org with no theme, an incomplete one, or a value that is not a plain hex", () => {
    expect(orgThemeVars({})).toEqual({});
    expect(orgThemeVars(undefined)).toEqual({});
    expect(orgThemeVars({ accent: "#1d4ed8" })).toEqual({});
    expect(orgThemeVars({ ...theme, accent: "red;} body{display:none" })).toEqual({});
    expect(orgThemeVars({ accent: "#1d4ed8", accent_fg: "#fff" }, "full")).toEqual({});
  });
});
