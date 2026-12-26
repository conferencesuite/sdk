import { CatalogPicker, CheckoutMount, PaymentStatus, RegistrationBadge, RegistrationCta, RegistrationDate, RegistrationForm } from "@conferencesuite/ui";
import { emptySelection, type Catalog, type Selection } from "@conferencesuite/core/registration/catalog";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { configOf } from "./config";
import { state } from "./stub";

/** Registration: the button and badges for your pages, the whole form with Stripe's embedded checkout, the picker and the return page. Try the access code **EARLY**. */
const meta: Meta = { title: "Registration" };
export default meta;
type Story = StoryObj;

export const Cta: Story = {
  name: "RegistrationCta, RegistrationBadge, RegistrationDate",
  render: (_a, { globals }) => {
    state.registrationOpen = true;
    const config = configOf(globals);
    return (
      <div className="flex flex-wrap items-center gap-4">
        <RegistrationCta config={config} registerHref="#register" />
        <span className="badge badge-secondary"><RegistrationBadge config={config} /></span>
        <span>Opens: <RegistrationDate config={config} /></span>
      </div>
    );
  },
};

export const CtaNotOpen: Story = {
  name: "RegistrationCta (not open)",
  render: (_a, { globals }) => {
    state.registrationOpen = false;
    const config = configOf(globals);
    return (
      <div className="flex flex-wrap items-center gap-4">
        <RegistrationCta config={config} />
        <span className="badge"><RegistrationBadge config={config} /></span>
        <span>Opens: <RegistrationDate config={config} /></span>
      </div>
    );
  },
};

export const Form: Story = {
  name: "RegistrationForm",
  render: (_a, { globals }) => {
    state.registrationOpen = true;
    return <RegistrationForm config={configOf(globals)} returnPath="/register/status" />;
  },
};

export const FormNotOpen: Story = {
  name: "RegistrationForm (not open)",
  render: (_a, { globals }) => {
    state.registrationOpen = false;
    return <RegistrationForm config={configOf(globals)} />;
  },
};

const CATALOG: Catalog = {
  currency: "usd",
  registration: { startDate: null, endDate: null, windowOpen: true },
  subscriptionActive: true,
  stripeAccount: "acct_demo",
  publishableKey: "pk_test_demo",
  tiers: [
    { id: "t1", name: "Standard", description: "Three days, all sessions", hidden: false, remaining: null, offers: [{ id: "o1", label: "", amount: 12000, currency: "usd", startsAt: null, endsAt: null, remaining: null }] },
    { id: "t2", name: "Student", description: "With a student ID", hidden: false, remaining: 4, offers: [{ id: "o2", label: "", amount: 4000, currency: "usd", startsAt: null, endsAt: null, remaining: 4 }] },
    { id: "t3", name: "Workshop only", description: "", hidden: false, remaining: 0, offers: [{ id: "o3", label: "", amount: 3000, currency: "usd", startsAt: null, endsAt: null, remaining: 0 }] },
  ],
  addons: [
    { id: "a1", category: "food", name: "Banquet dinner", description: "Thursday evening", maxPerPerson: 2, requiresRegistration: true, eligibleTierIds: null, remaining: null, offers: [{ id: "ao1", label: "", amount: 5500, currency: "usd", startsAt: null, endsAt: null, remaining: null }] },
    { id: "a2", category: "excursion", name: "Harbour tour", description: "", maxPerPerson: 1, requiresRegistration: true, eligibleTierIds: ["t1"], remaining: 10, offers: [{ id: "ao2", label: "", amount: 3000, currency: "usd", startsAt: null, endsAt: null, remaining: 10 }] },
  ],
};

function Picker({ addonsOnly = false }: { addonsOnly?: boolean }) {
  const [selection, setSelection] = useState<Selection>(emptySelection());
  return <CatalogPicker catalog={CATALOG} selection={selection} onChange={setSelection} addonsOnly={addonsOnly} onApplyCode={async (c) => c.toUpperCase() === "EARLY"} />;
}

export const Picked: Story = { name: "CatalogPicker", render: () => <Picker /> };
export const PickedAddons: Story = { name: "CatalogPicker (add-ons only)", render: () => <Picker addonsOnly /> };

export const Checkout: Story = {
  name: "CheckoutMount",
  render: () => <CheckoutMount publishableKey="pk_test_demo" stripeAccount="acct_demo" clientSecret="cs_sample_secret" />,
};

export const StatusPaid: Story = {
  name: "PaymentStatus (paid)",
  render: (_a, { globals }) => <PaymentStatus config={configOf(globals)} sessionId="cs_test_sample" registerHref="#register" homeHref="#home" />,
};

export const StatusMissing: Story = {
  name: "PaymentStatus (no session)",
  render: (_a, { globals }) => <PaymentStatus config={configOf(globals)} sessionId={null} registerHref="#register" />,
};
