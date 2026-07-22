import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderCoverLetterHtml, renderResumeHtml, type Profile } from "./profile-to-html.js";
import type { TailoringResult } from "../tailor/types.js";

interface Args {
  company?: string;
  role?: string;
  tailoring?: TailoringResult;
}

function parseArgs(argv: string[]): Args {
  const args: Args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--company") args.company = argv[++i];
    if (argv[i] === "--role") args.role = argv[++i];
  }
  return args;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function htmlToPdf(html: string, outPath: string): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({ path: outPath, format: "Letter", printBackground: true });
  } finally {
    await browser.close();
  }
}

/**
 * Renders a resume + cover letter PDF from profile.json. Without `opts.tailoring`
 * this is the generic Phase 2 stopgap (same content regardless of job); with it,
 * projects/skills are reordered/emphasized and the cover letter body is the
 * tailoring engine's output — profile.json is still the only source of facts
 * either way (see src/tailor/tailor.ts for the invention-prevention checks).
 */
export async function renderApplicationDocs(opts: Args = {}): Promise<{ resumePath: string; coverLetterPath: string }> {
  const profile: Profile = JSON.parse(readFileSync("data/profile.json", "utf-8"));

  const outDir = join("output", "resumes");
  mkdirSync(outDir, { recursive: true });

  const slug = opts.company ? slugify(opts.company) : "generic";
  const resumePath = join(outDir, `${slug}-resume.pdf`);
  const coverLetterPath = join(outDir, `${slug}-cover-letter.pdf`);

  const resumeTailoring = opts.tailoring
    ? { projectSelection: opts.tailoring.projectSelection, emphasizedSkills: opts.tailoring.emphasizedSkills, summaryLine: opts.tailoring.summaryLine }
    : undefined;

  await htmlToPdf(renderResumeHtml(profile, resumeTailoring), resumePath);
  await htmlToPdf(renderCoverLetterHtml(profile, { ...opts, body: opts.tailoring?.coverLetterBody }), coverLetterPath);

  return { resumePath, coverLetterPath };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { resumePath, coverLetterPath } = await renderApplicationDocs(args);
  console.log(`Resume written to ${resumePath}`);
  console.log(`Cover letter written to ${coverLetterPath}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
