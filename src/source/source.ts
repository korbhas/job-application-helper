import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { listGreenhouseOpenings, listAshbyOpenings, getListingText } from "./list-openings.js";
import { isJuniorFriendlyTitle } from "./relevance.js";
import { scoreFit } from "./fit-score.js";
import type { Profile } from "../render/profile-to-html.js";

interface Company {
  name: string;
  atsPlatform: string | null;
  boardUrl: string | null;
  mode: string;
}

export interface SourceOptions {
  minFit: number;
}

export interface SourceResult {
  company: string;
  title: string;
  url: string;
  fitScore: number;
  inserted: boolean;
}

// Only these two ATS platforms have a listing scraper (list-openings.ts) —
// deliberately not Lever (no company on the current list uses it, so there's
// nothing real to verify a scraper against) and not the in-house/Workday/
// Oracle HCM/SmartRecruiters assisted-mode boards (too heterogeneous to
// scrape reliably; those stay manual via the dashboard's "+ New draft" form).
const SOURCEABLE_PLATFORMS = new Set(["greenhouse", "ashby"]);

export async function sourceJobs(opts: SourceOptions = { minFit: 20 }): Promise<SourceResult[]> {
  const { companies } = JSON.parse(readFileSync("data/companies.json", "utf-8")) as { companies: Company[] };
  const profile: Profile = JSON.parse(readFileSync("data/profile.json", "utf-8"));

  const prisma = new PrismaClient();
  const browser = await chromium.launch();
  const results: SourceResult[] = [];

  try {
    for (const company of companies) {
      if (!company.boardUrl || !company.atsPlatform || !SOURCEABLE_PLATFORMS.has(company.atsPlatform)) continue;

      const page = await browser.newPage();
      let listings;
      try {
        listings =
          company.atsPlatform === "greenhouse"
            ? await listGreenhouseOpenings(page, company.boardUrl)
            : await listAshbyOpenings(page, company.boardUrl);
      } catch (err) {
        console.error(`Failed to list openings for ${company.name}: ${(err as Error).message}`);
        await page.close();
        continue;
      }

      const candidates = listings.filter((l) => isJuniorFriendlyTitle(l.title));

      for (const candidate of candidates) {
        const existing = await prisma.application.findFirst({ where: { company: company.name, jobUrl: candidate.url } });
        if (existing) continue;

        let text: string;
        try {
          text = await getListingText(page, candidate.url);
        } catch (err) {
          console.error(`Failed to fetch listing text for ${candidate.url}: ${(err as Error).message}`);
          continue;
        }

        const fitScore = scoreFit(profile, text, candidate.title);

        if (fitScore < opts.minFit) {
          results.push({ company: company.name, title: candidate.title, url: candidate.url, fitScore, inserted: false });
          continue;
        }

        await prisma.application.create({
          data: {
            company: company.name,
            role: candidate.title,
            source: company.atsPlatform,
            jobUrl: candidate.url,
            mode: company.mode,
            status: "sourced",
            fitScore,
            jobDescription: text,
          },
        });
        results.push({ company: company.name, title: candidate.title, url: candidate.url, fitScore, inserted: true });
      }

      await page.close();
    }
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }

  return results;
}
