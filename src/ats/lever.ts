import type { AtsAdapter } from "./types.js";

// Verified 2026-07-22 against a live jobs.lever.co posting's /apply form.
// Lever's standard fields use stable `name` attributes (name, email, phone,
// resume, org). LinkedIn is an optional custom field on some boards
// (typically name="urls[LinkedIn]") — matched by selector where present,
// falling back to label text.
//
// Caveat: Lever's apply form embeds an hCaptcha (hidden `h-captcha-response`
// input). Automated submission can be silently flagged or rejected by it —
// see detectCaptcha() in fill-common.ts, which the apply orchestrator checks
// before ever allowing --submit to go through on a Lever board.
export const leverAdapter: AtsAdapter = {
  platform: "lever",
  normalizeApplyUrl: (jobUrl) => (jobUrl.replace(/\/+$/, "").endsWith("/apply") ? jobUrl : `${jobUrl.replace(/\/+$/, "")}/apply`),
  fieldSpecs: [
    { key: "fullName", selectors: ['input[name="name"]'], labelPatterns: [/full name/i], kind: "text" },
    { key: "email", selectors: ['input[name="email"]'], labelPatterns: [/^email/i], kind: "text" },
    { key: "phone", selectors: ['input[name="phone"]'], labelPatterns: [/^phone/i], kind: "text" },
    { key: "linkedin", selectors: ['input[name="urls[LinkedIn]"]'], labelPatterns: [/linkedin/i], kind: "text" },
    { key: "github", selectors: ['input[name="urls[GitHub]"]'], labelPatterns: [/github/i], kind: "text" },
    { key: "resume", selectors: ['input[name="resume"]'], labelPatterns: [], kind: "file" },
  ],
};
