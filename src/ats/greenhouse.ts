import type { AtsAdapter } from "./types.js";

// Verified 2026-07-22 against a live job-boards.greenhouse.io/postman posting.
// Greenhouse's standard system fields have stable ids across every Greenhouse
// board (#first_name, #last_name, #email, #phone, #resume, #cover_letter) — the
// visible <label> text for the two file inputs is just "Attach", so id
// selectors are used there instead of label matching. Per-job custom questions
// (LinkedIn, work authorization, etc.) get dynamic `question_<id>` ids, so
// those are matched by label text instead.
export const greenhouseAdapter: AtsAdapter = {
  platform: "greenhouse",
  normalizeApplyUrl: (jobUrl) => jobUrl,
  fieldSpecs: [
    { key: "firstName", selectors: ["#first_name"], labelPatterns: [/^first name/i], kind: "text" },
    { key: "lastName", selectors: ["#last_name"], labelPatterns: [/^last name/i], kind: "text" },
    { key: "email", selectors: ["#email"], labelPatterns: [/^email/i], kind: "text" },
    { key: "phone", selectors: ["#phone"], labelPatterns: [/^phone/i], kind: "text" },
    { key: "linkedin", labelPatterns: [/linkedin/i], kind: "text" },
    { key: "github", labelPatterns: [/github/i], kind: "text" },
    { key: "resume", selectors: ["#resume"], labelPatterns: [], kind: "file" },
    { key: "coverLetter", selectors: ["#cover_letter"], labelPatterns: [], kind: "file" },
  ],
};
