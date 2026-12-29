import { describe, expect, it } from "vitest";
import * as api from "../index";

// The runtime surface of @conferencesuite/core. Adding or removing a name here
// is a change to the public API: update docs/public-api.md and add a changeset.
describe("core public API", () => {
  it("exports exactly the documented names", () => {
    expect(Object.keys(api).sort()).toEqual(
      [
        "SuiteError", "toSuiteError", "resolveOrg", "orgThemeVars", "EMAIL_FROM_DOMAIN", "SPAM_HINT",
        "checkEmail", "getOrg", "linkAccount", "createAuthService", "createSuiteSession",
        "createFormCheckout", "getCatalog", "getCheckoutStatus", "getMembership", "getProfile",
        "registrationState", "formatDay", "registrationMessage", "isAccountExists",
        "getPublicForm", "submitForm", "buildSubmissionData", "validateDetails", "validateValues", "checkUploads", "signUploads", "uploadFiles", "getEntryHistory",
        "getMyAgenda", "getSchedule", "publicFeedUrl", "putMyAgenda", "webcalUrl",
        "formatMoney", "fromMinor", "toMinor", "institutionOk", "nameOk",
      ].sort(),
    );
  });
});
