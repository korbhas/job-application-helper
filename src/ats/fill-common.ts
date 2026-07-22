import type { Page } from "playwright";
import type { AtsAdapter, ApplicantData, FieldKey } from "./types.js";

// Self-identification / EEO-style questions. These are voluntary demographic
// disclosures with no corresponding fact in profile.json — never auto-fill
// them, regardless of whether the form marks them required.
const SENSITIVE_LABEL_PATTERN = /gender|ethnicit|race\b|hispanic|latino|veteran|disabilit|sexual orientation|pronoun/i;

const REQUIRED_MARK_PATTERN = /[*✱]|\(required\)/i;

function valueFor(data: ApplicantData, key: FieldKey): string | undefined {
  switch (key) {
    case "resume":
      return data.resumePath;
    case "coverLetter":
      return data.coverLetterPath;
    default:
      return data[key];
  }
}

export async function detectCaptcha(page: Page): Promise<boolean> {
  const selectors = [
    'iframe[src*="recaptcha"]',
    'iframe[src*="hcaptcha"]',
    'textarea[name="g-recaptcha-response"]',
    'input[name="h-captcha-response"]',
  ];
  for (const sel of selectors) {
    if ((await page.locator(sel).count()) > 0) return true;
  }
  return false;
}

export interface FillOutcome {
  applyUrl: string;
  filled: FieldKey[];
  skipped: string[];
  unfilledRequired: string[];
}

export async function fillApplication(page: Page, adapter: AtsAdapter, jobUrl: string, data: ApplicantData): Promise<FillOutcome> {
  const applyUrl = adapter.normalizeApplyUrl(jobUrl);
  await page.goto(applyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  // Ashby/Lever render the form client-side after load, on no fixed schedule —
  // a blind sleep here was observed to flake (fields sometimes present at 2s,
  // sometimes not yet mounted). Wait for actual form inputs to exist instead.
  await page
    .waitForFunction(() => document.querySelectorAll("input, textarea, select").length > 3, undefined, { timeout: 15000 })
    .catch(() => {});

  const filled: FieldKey[] = [];

  for (const spec of adapter.fieldSpecs) {
    let matched = false;
    const candidateLocators = [
      ...(spec.selectors ?? []).map((sel) => page.locator(sel).first()),
      ...spec.labelPatterns.map((pattern) => page.getByLabel(pattern).first()),
    ];
    const rawValue = valueFor(data, spec.key);
    if (!rawValue) continue; // nothing in profile.json for this field — leave unfilled, don't claim otherwise

    for (const locator of candidateLocators) {
      const count = await locator.count().catch(() => 0);
      if (count === 0) continue;
      try {
        if (spec.kind === "file") {
          await locator.setInputFiles(rawValue);
        } else {
          await locator.fill(rawValue);
        }
        matched = true;
      } catch {
        // Locator matched but the input wasn't fillable this way (e.g. a custom
        // widget) — leave it for the unfilledRequired scan below.
      }
      if (matched) break;
    }
    if (matched) filled.push(spec.key);
  }

  const skipped: string[] = [];
  const unfilledRequired: string[] = [];

  const labelInfos = await page.$$eval("label", (labels) =>
    labels.map((l) => {
      const text = (l as HTMLElement).innerText?.trim() ?? "";
      const forId = l.getAttribute("for");
      const input = forId ? document.getElementById(forId) : l.querySelector("input, textarea, select");
      const value = input ? (input as HTMLInputElement).value : "";
      const type = input ? (input as HTMLInputElement).type : "";
      return { text, value, type };
    })
  );

  for (const info of labelInfos) {
    if (!info.text || info.type === "hidden" || info.type === "radio" || info.type === "checkbox" || info.type === "file") continue;
    if (SENSITIVE_LABEL_PATTERN.test(info.text)) {
      skipped.push(info.text);
      continue;
    }
    const looksRequired = REQUIRED_MARK_PATTERN.test(info.text);
    if (looksRequired && !info.value) {
      unfilledRequired.push(info.text);
    }
  }

  return { applyUrl, filled, skipped, unfilledRequired };
}
