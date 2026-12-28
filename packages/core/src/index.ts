/**
 * The supported public API of @conferencesuite/core. Everything else in this
 * package is internal: deep imports keep working until 1.0 but are not covered
 * by semver. See docs/public-api.md.
 */

// Config and errors
export { SuiteError, toSuiteError } from "./errors";
export type { ResolvedConfig, SuiteConfig } from "./types";
export { resolveOrg } from "./org";
export { orgThemeVars } from "./theme";
export type { OrgThemeMode } from "./theme";

// Email
export { EMAIL_FROM_DOMAIN, SPAM_HINT } from "./email";

// Auth
export { checkEmail, getOrg, linkAccount } from "./auth/api";
export type { OrgPublic } from "./auth/api";
export { createAuthService } from "./auth/service";
export type { AuthService, SignInResult, SignUpResult } from "./auth/service";
export { createSuiteSession } from "./auth/session";
export type { SuiteSession } from "./auth/session";

// Registration
export { createFormCheckout, getCatalog, getCheckoutStatus } from "./registration/api";
export { getMembership, getProfile } from "./registration/member";
export { registrationState, formatDay } from "./registration/options";
export type { RegistrationState } from "./registration/options";
export { registrationMessage, isAccountExists } from "./registration/errors";
export type { RegistrationCode } from "./registration/errors";
export type {
  Catalog,
  CatalogAddon,
  CatalogOffer,
  CatalogTier,
  RegistrationWindow,
  Selection,
} from "./registration/catalog";
export type { CheckoutStatus, FieldValue, FormField, Membership, PersonValue } from "./registration/types";

// Forms
export { getPublicForm, submitForm } from "./forms/api";
export { getEntryHistory } from "./forms/history";
export type { EntryVersion } from "./forms/history";
export type { FormBanner, PublicForm } from "./forms/types";
export { checkUploads, signUploads, uploadFiles } from "./forms/upload";
export type { FileCheck, SignedUpload, UploadItem, UploadOutcome, UploadProgress } from "./forms/upload";
export { buildSubmissionData, validateDetails, validateValues } from "./registration/validation";

// Schedule
export { getMyAgenda, getSchedule, publicFeedUrl, putMyAgenda, webcalUrl } from "./schedule/api";
export type {
  Filters,
  Schedule,
  ScheduleRoom,
  ScheduleSession,
  ScheduleSpeaker,
  ScheduleTheme,
  ScheduleTrack,
} from "./schedule/types";

// Money and names
export { formatMoney, fromMinor, toMinor } from "./money";
export type { CurrencyCode } from "./currencies";
export { institutionOk, nameOk } from "./names";
