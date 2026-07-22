export interface ApplicantData {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  linkedin: string;
  github: string;
  resumePath: string;
  coverLetterPath: string;
}

export type FieldKey = keyof Omit<ApplicantData, "resumePath" | "coverLetterPath"> | "resume" | "coverLetter";

export interface FieldSpec {
  key: FieldKey;
  /** Stable CSS selectors (e.g. known system-field ids), tried first. */
  selectors?: string[];
  /** Fuzzy label-text fallback, for fields whose element id is per-job/dynamic. */
  labelPatterns: RegExp[];
  kind: "text" | "file";
}

export type AtsPlatform = "greenhouse" | "lever" | "ashby";

export interface AtsAdapter {
  platform: AtsPlatform;
  /** Turns a job posting URL into the URL that actually has the application form on it. */
  normalizeApplyUrl(jobUrl: string): string;
  fieldSpecs: FieldSpec[];
}

export interface ApplyResult {
  platform: AtsPlatform;
  jobUrl: string;
  applyUrl: string;
  screenshotPath: string;
  filled: FieldKey[];
  skipped: string[];
  unfilledRequired: string[];
  captchaDetected: boolean;
  submitted: boolean;
}
