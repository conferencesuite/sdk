import "@conferencesuite/elements";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { createElement } from "react";
import { state, SUITE } from "./stub";

/**
 * The web components, on a stubbed suite (they are plain custom elements: React is only Storybook's host here). Use the
 * **Org theme** switcher in the toolbar: each set is what an organizer picks in the suite's organization settings
 * (all meet WCAG AA), and `theme="org"` applies it. Your own page can set `--cs-bg`, `--cs-fg`, `--cs-surface`,
 * `--cs-accent` and `--cs-accent-fg` instead. Try the access code **EARLY** in the registration.
 */
const meta: Meta = { title: "Elements" };
export default meta;
type Story = StoryObj;

const orgOf = (globals: Record<string, unknown>) => String(globals.orgTheme ?? "Default");
const el = (tag: string, globals: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  createElement(tag, { org: orgOf(globals), "suite-url": SUITE, theme: "org", ...extra });

export const Registration: Story = {
  name: "<cs-registration> (the whole registration)",
  render: (_a, { globals }) => {
    state.registrationOpen = true;
    return el("cs-registration", globals, { form: "reg" });
  },
};

export const RegistrationClosed: Story = {
  name: "<cs-registration> (not open)",
  render: (_a, { globals }) => {
    state.registrationOpen = false;
    return el("cs-registration", globals, { form: "reg" });
  },
};

export const RegistrationCompact: Story = {
  name: "<cs-registration compact> (status and a link)",
  render: (_a, { globals }) => {
    state.registrationOpen = true;
    return el("cs-registration", globals, { compact: true, "register-href": "#register" });
  },
};

export const Schedule: Story = {
  name: "<cs-schedule>",
  render: (_a, { globals }) => el("cs-schedule", globals),
};

export const Auth: Story = {
  name: "<cs-auth>",
  render: (_a, { globals }) => el("cs-auth", globals),
};
