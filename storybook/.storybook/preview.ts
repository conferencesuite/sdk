import type { Preview } from "@storybook/web-components-vite";
import { installSuiteStub, THEMES } from "../stories/stub";

installSuiteStub();

const preview: Preview = {
  // The toolbar's theme switcher: the organizer's chosen colours, as the suite would send them (`theme="org"`)
  globalTypes: {
    orgTheme: {
      description: "The organization's chosen colours",
      toolbar: { title: "Org theme", icon: "paintbrush", items: Object.keys(THEMES), dynamicTitle: true },
    },
  },
  initialGlobals: { orgTheme: "Default" },
  parameters: { layout: "padded", a11y: { test: "error" } },
  decorators: [
    (story, ctx) => {
      // Each theme is its own org name, so the SDK's org cache never hands one theme's colours to another
      document.body.dataset.theme = ctx.globals.orgTheme;
      return story();
    },
  ],
};
export default preview;
