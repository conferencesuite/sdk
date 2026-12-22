import type { StorybookConfig } from "@storybook/web-components-vite";

const config: StorybookConfig = {
  stories: ["../stories/**/*.stories.ts"],
  framework: "@storybook/web-components-vite",
  // Served from https://conferencesuite.github.io/sdk/storybook/
  viteFinal: (c) => ({ ...c, base: "./" }),
};
export default config;
