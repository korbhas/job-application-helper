import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { AtsAdapter, ApplicantData, ApplyResult } from "./types.js";
import { fillApplication, detectCaptcha } from "./fill-common.js";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * Drives one ATS adapter against one job posting. Always fills the form and
 * screenshots it. Only clicks submit if `submit` is true AND there are no
 * unfilled required fields AND no captcha was detected — a captcha means an
 * automated click may be silently rejected/flagged by the ATS's bot defenses,
 * so that case always falls back to "fill it, let a human submit."
 */
export async function applyToJob(
  adapter: AtsAdapter,
  jobUrl: string,
  applicant: ApplicantData,
  opts: { submit: boolean; companyName: string }
): Promise<ApplyResult> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const { applyUrl, filled, skipped, unfilledRequired } = await fillApplication(page, adapter, jobUrl, applicant);
    // Captcha widgets (recaptcha/hcaptcha iframes) can load asynchronously well
    // after the form itself is interactive, so give it a beat before checking —
    // and check again immediately before the submit click, since a false
    // "no captcha" reading here would let an automated click through unguarded.
    await page.waitForTimeout(1500);
    let captchaDetected = await detectCaptcha(page);

    const screenshotDir = join("output", "applications");
    mkdirSync(screenshotDir, { recursive: true });
    const screenshotPath = join(screenshotDir, `${slugify(opts.companyName)}-${Date.now()}.png`);
    await page.screenshot({ path: screenshotPath, fullPage: true });

    let submitted = false;

    if (opts.submit && unfilledRequired.length === 0) {
      captchaDetected = captchaDetected || (await detectCaptcha(page));
      if (!captchaDetected) {
        const submitButton = page.getByRole("button", { name: /submit application|submit/i }).first();
        if ((await submitButton.count()) > 0) {
          await submitButton.click();
          await page.waitForTimeout(3000);
          submitted = true;
        }
      }
    }

    return {
      platform: adapter.platform,
      jobUrl,
      applyUrl,
      screenshotPath,
      filled,
      skipped,
      unfilledRequired,
      captchaDetected,
      submitted,
    };
  } finally {
    await browser.close();
  }
}
