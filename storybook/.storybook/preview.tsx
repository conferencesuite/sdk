import type { Preview } from "@storybook/react-vite";
import { SuiteAuth } from "@conferencesuite/ui";
import { useEffect } from "react";
import { installSuiteStub, REGISTRATION_FORM, setSignedIn, SUITE, THEMES } from "../stories/stub";
import "./styles.css";

installSuiteStub();

const preview: Preview = {
  globalTypes: {
    orgTheme: {
      description: "The organization's chosen colours",
      toolbar: { title: "Org theme", icon: "paintbrush", items: Object.keys(THEMES), dynamicTitle: true },
    },
    mode: {
      description: "Light or dark site theme",
      toolbar: { title: "Mode", icon: "mirror", items: ["light", "dark"], dynamicTitle: true },
    },
    account: {
      description: "Who is looking at the page",
      toolbar: { title: "Account", icon: "user", items: ["Guest", "Signed in"], dynamicTitle: true },
    },
  },
  initialGlobals: { orgTheme: "Default", mode: "light", account: "Guest" },
  parameters: { layout: "padded", controls: { disable: true } },
  decorators: [
    (Story, ctx) => {
      const { orgTheme, mode, account } = ctx.globals as { orgTheme: string; mode: string; account: string };
      // The signed-in session is a cookie the SDK reads on mount, so it is set before the provider is created
      setSignedIn(account === "Signed in");
      useEffect(() => {
        document.documentElement.dataset.theme = mode === "dark" ? "docs-dark" : "docs-light";
        // Each theme is its own org name, so the SDK's org cache never hands one theme's colours to another
        document.body.dataset.theme = orgTheme;
      }, [mode, orgTheme]);
      return (
        <SuiteAuth key={`${orgTheme}-${account}`} config={{ org: orgTheme, suiteUrl: SUITE, registrationFormId: REGISTRATION_FORM }}>
          <Story />
        </SuiteAuth>
      );
    },
  ],
};
export default preview;
