import { AuthButton, AuthDialog, AuthNotice } from "@conferencesuite/ui";
import { useAuth } from "@conferencesuite/react";
import type { Meta, StoryObj } from "@storybook/react-vite";

/**
 * Sign-in and sign-up. `SuiteAuth` (every story here is already inside one) provides the state and renders the dialog and the
 * notice; the buttons just open it. Try `ada@example.com` (has an account: password step) and any other address (sign up).
 * Switch **Account** in the toolbar to see the signed-in menu.
 */
const meta: Meta = { title: "Auth" };
export default meta;
type Story = StoryObj;

export const SignInButton: Story = {
  name: "AuthButton",
  render: () => (
    <div className="navbar rounded-box bg-base-200">
      <div className="flex-1 px-2 font-bold">Example conference</div>
      <AuthButton accountLinks={[{ label: "My account", href: "#account" }]} />
    </div>
  ),
};

function Openers() {
  const auth = useAuth();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-primary" onClick={() => auth.open("signin")}>
        Open sign in
      </button>
      <button type="button" className="btn" onClick={() => auth.open("signup")}>
        Open sign up
      </button>
    </div>
  );
}

export const Dialog: Story = {
  name: "AuthDialog",
  render: () => (
    <>
      <p className="mb-3">The dialog is mounted once (by <code>SuiteAuth</code>); anything can open it with <code>useAuth().open(...)</code>.</p>
      <Openers />
      <AuthDialog />
    </>
  ),
};

export const Notice: Story = {
  name: "AuthNotice",
  render: () => (
    <>
      <p className="mb-3">After a sign-in the dialog closes and the notice announces it (a polite live region), then goes away on its own. Sign in with <code>ada@example.com</code> to see it (the sample suite does not accept the password, so the error shows instead).</p>
      <Openers />
      <AuthNotice />
    </>
  ),
};
