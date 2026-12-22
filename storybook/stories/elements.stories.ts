import "@conferencesuite/elements";
import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { state, SUITE } from "./stub";

/**
 * The three elements, on a stubbed suite. Use the **Org theme** switcher in the toolbar: each set is what an organizer
 * picks in the suite's organization settings (all meet WCAG AA), and `theme="org"` applies it. Your own page can set
 * `--cs-bg`, `--cs-fg`, `--cs-surface`, `--cs-accent` and `--cs-accent-fg` instead.
 */
const meta: Meta = { title: "Elements" };
export default meta;
type Story = StoryObj;

const orgOf = (globals: Record<string, unknown>) => String(globals.orgTheme ?? "Default");

export const Registration: Story = {
  render: (_a, { globals }) => {
    state.registrationOpen = true;
    return html`<cs-registration org=${orgOf(globals)} suite-url=${SUITE} theme="org" register-href="#register"></cs-registration>`;
  },
};

export const RegistrationClosed: Story = {
  name: "Registration (not open)",
  render: (_a, { globals }) => {
    state.registrationOpen = false;
    return html`<cs-registration org=${orgOf(globals)} suite-url=${SUITE} theme="org"></cs-registration>`;
  },
};

export const Schedule: Story = {
  render: (_a, { globals }) => html`<cs-schedule org=${orgOf(globals)} suite-url=${SUITE} theme="org"></cs-schedule>`,
};

export const Auth: Story = {
  render: (_a, { globals }) => html`<cs-auth org=${orgOf(globals)} suite-url=${SUITE} theme="org"></cs-auth>`,
};
