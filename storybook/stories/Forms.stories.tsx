import { EntryHistory, ProposalForm } from "@conferencesuite/ui";
import { FieldInput } from "@conferencesuite/ui/fields";
import { FormBanner } from "@conferencesuite/ui/FormBanner";
import type { FieldValue, FormField } from "@conferencesuite/core/registration/types";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { configOf } from "./config";
import { PROPOSAL_FORM } from "./stub";

/** Any public form of the organization, rendered natively: abstracts, sessions, surveys. Nothing is saved in these samples. */
const meta: Meta = { title: "Forms" };
export default meta;
type Story = StoryObj;

export const Proposal: Story = {
  name: "ProposalForm",
  render: (_a, { globals }) => <ProposalForm config={configOf(globals)} formId={PROPOSAL_FORM} fallbackUrl="https://www.conferencesuite.net" />,
};

export const History: Story = {
  name: "EntryHistory (switch Account to Signed in)",
  render: (_a, { globals }) => <EntryHistory config={configOf(globals)} formId={PROPOSAL_FORM} heading="Your entry" />,
};

export const Banner: Story = {
  name: "FormBanner",
  render: () => (
    <div className="card bg-base-200">
      <FormBanner banner={{ url: "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='400'%3E%3Crect width='1600' height='400' fill='%23047857'/%3E%3C/svg%3E", alt: "Green banner" }} />
      <div className="card-body">The banner spans the card edge to edge.</div>
    </div>
  ),
};

const FIELDS: FormField[] = [
  { id: "t", type: "text", title: "Title", description: "A short, descriptive title", required: true, maxLength: 80 },
  { id: "a", type: "textarea", title: "Abstract", description: "Up to 100 words", required: true, maxWords: 100 },
  { id: "k", type: "select", title: "Format", description: "", required: false, items: [{ key: "talk", label: "Talk" }, { key: "poster", label: "Poster" }] },
  { id: "p", type: "person", title: "Presenter", description: "", required: true, extras: { email: true, title: true } },
  { id: "r", type: "text", title: "Keywords", description: "Add up to five", required: false, repeatable: true, maxItems: 5, itemLabel: "Keyword" },
];

export const Fields: Story = {
  name: "FieldInput (every field type)",
  render: () => {
    const [values, setValues] = useState<Record<string, FieldValue>>({});
    return (
      <div className="flex max-w-xl flex-col gap-5">
        {FIELDS.map((f) => (
          <FieldInput key={f.id} field={f} value={values[f.id]} onChange={(v) => setValues((c) => ({ ...c, [f.id]: v }))} />
        ))}
      </div>
    );
  },
};
