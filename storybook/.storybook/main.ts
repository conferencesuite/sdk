import tailwindcss from "@tailwindcss/vite";
import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../stories/**/*.stories.@(ts|tsx)"],
  framework: "@storybook/react-vite",
  // Served from https://conferencesuite.github.io/sdk/storybook/
  viteFinal: (c) => ({ ...c, base: "./", plugins: [...(c.plugins ?? []), tailwindcss()] }),
};
export default config;
