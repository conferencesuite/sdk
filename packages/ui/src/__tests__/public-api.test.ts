import { describe, expect, it } from "vitest";
import * as api from "../index";

// Adding or removing a name here is a public API change: update docs/public-api.md and add a changeset.
describe("ui public API", () => {
  it("exports exactly the documented names", () => {
    expect(Object.keys(api).sort()).toEqual(
      [
        "AuthButton", "AuthDialog", "AuthNotice", "CatalogPicker", "CheckoutMount", "EntryHistory", "OrgTheme", "PaymentStatus", "ProposalForm",
        "RegistrationBadge", "RegistrationCta", "RegistrationDate", "RegistrationForm", "ScheduleBadge", "SchedulePage",
        "SessionDialog", "SuiteAuth",
      ].sort(),
    );
  });
});
