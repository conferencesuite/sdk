import { OrgTheme, RegistrationCta } from "@conferencesuite/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { configOf } from "./config";

/** `OrgTheme` renders nothing: it paints the SDK's components with the colours the organizer chose in the suite. Switch **Org theme** in the toolbar. */
const meta: Meta = { title: "Theme" };
export default meta;
type Story = StoryObj;

export const Org: Story = {
  name: "OrgTheme",
  render: (_a, { globals }) => {
    const config = configOf(globals);
    return (
      <>
        <OrgTheme config={config} />
        <div className="flex flex-col gap-3">
          <p>The button below takes the organization's accent colour.</p>
          <div><RegistrationCta config={config} registerHref="#register" /></div>
        </div>
      </>
    );
  },
};
