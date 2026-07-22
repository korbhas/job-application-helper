import type { AtsAdapter } from "./types.js";

// Verified 2026-07-22 against a live jobs.ashbyhq.com/ramp/<id>/application form.
// Ashby's own "system fields" (name/email/resume) get stable `_systemfield_*`
// ids; everything else — including Phone and LinkedIn on the board tested —
// is a per-job custom question with a random UUID id, so those are matched by
// label text instead.
//
// Caveat: Ashby's form also embeds a hidden Google reCAPTCHA response field.
// Same handling as Lever — detectCaptcha() gates automated submission.
export const ashbyAdapter: AtsAdapter = {
  platform: "ashby",
  normalizeApplyUrl: (jobUrl) => (jobUrl.replace(/\/+$/, "").endsWith("/application") ? jobUrl : `${jobUrl.replace(/\/+$/, "")}/application`),
  fieldSpecs: [
    { key: "fullName", selectors: ["#_systemfield_name"], labelPatterns: [/legal name|full name|^name/i], kind: "text" },
    { key: "email", selectors: ["#_systemfield_email"], labelPatterns: [/^email/i], kind: "text" },
    { key: "phone", selectors: ["#_systemfield_phone"], labelPatterns: [/^phone/i], kind: "text" },
    { key: "linkedin", labelPatterns: [/linkedin/i], kind: "text" },
    { key: "github", labelPatterns: [/github/i], kind: "text" },
    { key: "resume", selectors: ["#_systemfield_resume"], labelPatterns: [], kind: "file" },
  ],
};
