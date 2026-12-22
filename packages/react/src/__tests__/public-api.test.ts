import { describe, expect, it } from "vitest";
import * as api from "../index";

// Adding or removing a name here is a public API change: update docs/public-api.md and add a changeset.
describe("react public API", () => {
  it("exports exactly the documented names", () => {
    expect(Object.keys(api).sort()).toEqual(
      ["AuthProvider", "useAuth", "useAgenda", "useEntryHistory", "useOrgConfig", "useOrgTheme", "useSuiteForm", "useRegistration", "useRegistrationActions", "useRegistrationState", "useSchedule"].sort(),
    );
  });
});
