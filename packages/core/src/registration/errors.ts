import { SuiteError } from "../errors";

/** Codes the suite's registration guards raise (see the suite's registration_guard). */
export type RegistrationCode =
  | "subscription_inactive"
  | "registration_limit"
  | "member_limit"
  | "registration_closed"
  | "already_registered"
  | "account_exists"
  | "payment_pending"
  | "plan_inactive"
  | "sold_out"
  | "offer_closed"
  | "invalid_code"
  | "not_eligible"
  | "addon_requires_registration"
  | "addon_limit"
  | "nothing_selected"
  | "not_sold_here"
  | "addon_unavailable";

const MESSAGES: Record<RegistrationCode, string> = {
  subscription_inactive: "Registration is not open right now.",
  registration_closed: "Registration is not open right now.",
  registration_limit: "Registration is full. Please contact the organizers.",
  member_limit: "This conference isn't accepting new registrations right now. Please contact the organizers.",
  already_registered: "You are already registered for this conference.",
  account_exists: "That email already has an account. Sign in to continue; your details are kept.",
  payment_pending: "Your bank transfer hasn't arrived yet. Finish it, or contact the organizers, before paying again.",
  plan_inactive: "Registration is not available right now.",
  sold_out: "That option just sold out. Choose another.",
  offer_closed: "That price is no longer available. Choose another.",
  invalid_code: "That access code didn't match. Check it and try again.",
  not_eligible: "One of your add-ons isn't available with that registration. Remove it or choose another.",
  addon_requires_registration: "Add-ons need a registration. Choose a registration option too.",
  addon_limit: "You've reached the most of an add-on one person can take.",
  nothing_selected: "Choose a registration option to continue.",
  not_sold_here: "This form doesn't sell that. Reload the page and choose again.",
  addon_unavailable: "We couldn't add that for this email. Use the email you registered with, or sign in.",
};

export const isRegistrationCode = (code: unknown): code is RegistrationCode =>
  typeof code === "string" && code in MESSAGES;

/** A friendly sentence for an error: our wording for a known guard code, else the server's message. */
export function registrationMessage(error: unknown): string {
  if (error instanceof SuiteError) {
    if (isRegistrationCode(error.code)) return MESSAGES[error.code];
    if (error.code === "network") return "We could not reach the server. Check your connection and try again.";
    return error.message || "Something went wrong. Try again.";
  }
  return "Something went wrong. Try again.";
}

/** The suite's 409 `account_exists`: a guest used an email that has an account. */
export const isAccountExists = (error: unknown): boolean => error instanceof SuiteError && error.code === "account_exists";
