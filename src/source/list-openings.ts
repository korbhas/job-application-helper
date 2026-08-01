import type { Page } from "playwright";

export interface JobListing {
  title: string;
  url: string;
}

/** Verified 2026-07-22 against job-boards.greenhouse.io/postman — every posting
 * link matches `a[href*="/jobs/"]`, with the anchor's own text being
 * "Title\n\nLocation" (occasionally with a "New" badge glued onto the title). */
export async function listGreenhouseOpenings(page: Page, boardUrl: string): Promise<JobListing[]> {
  await page.goto(boardUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page
    .waitForFunction(() => document.querySelectorAll('a[href*="/jobs/"]').length > 0, undefined, { timeout: 15000 })
    .catch(() => {});

  const raw = await page.$$eval('a[href*="/jobs/"]', (as) =>
    as.map((a) => ({ href: (a as HTMLAnchorElement).href, text: a.textContent?.trim() ?? "" }))
  );

  const seen = new Set<string>();
  const out: JobListing[] = [];
  for (const r of raw) {
    if (!/\/jobs\/\d+$/.test(r.href) || seen.has(r.href)) continue;
    seen.add(r.href);
    out.push({ title: r.text.split("\n")[0].trim(), url: r.href });
  }
  return out;
}

/** Verified 2026-07-22 against jobs.ashbyhq.com/ramp — each posting card IS the
 * anchor (`a[href*="/<company>/<uuid>"]`), and the anchor's own innerText is
 * "Title\n\nDepartment • Location • ...", so the first line is the title. */
export async function listAshbyOpenings(page: Page, boardUrl: string): Promise<JobListing[]> {
  await page.goto(boardUrl, { waitUntil: "networkidle", timeout: 30000 });
  const companySlug = boardUrl.replace(/\/+$/, "").split("/").pop() ?? "";
  const selector = `a[href*="/${companySlug}/"]`;

  await page
    .waitForFunction((sel) => document.querySelectorAll(sel).length > 0, selector, { timeout: 15000 })
    .catch(() => {});

  const raw = await page.$$eval(selector, (as) => as.map((a) => ({ href: (a as HTMLAnchorElement).href, text: a.textContent?.trim() ?? "" })));

  const seen = new Set<string>();
  const out: JobListing[] = [];
  for (const r of raw) {
    if (!/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.href) || seen.has(r.href)) continue;
    seen.add(r.href);
    out.push({ title: r.text.split("\n")[0].trim(), url: r.href });
  }
  return out;
}

/** Full visible text of a listing's detail page — used for fit-scoring and
 * cached on the Application row so drafting later doesn't need to re-scrape. */
export async function getListingText(page: Page, jobUrl: string): Promise<string> {
  await page.goto(jobUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(1000);
  const text = await page.evaluate(() => document.body.innerText);
  return text.slice(0, 8000);
}
