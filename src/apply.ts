import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { renderApplicationDocs } from "./render/render-resume.js";
import { greenhouseAdapter } from "./ats/greenhouse.js";
import { leverAdapter } from "./ats/lever.js";
import { ashbyAdapter } from "./ats/ashby.js";
import { applyToJob } from "./ats/apply.js";
import { tailorApplication } from "./tailor/tailor.js";
import type { AtsAdapter, ApplicantData } from "./ats/types.js";
import type { Profile } from "./render/profile-to-html.js";

try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional — only needed when --job-description(-file) triggers tailoring
}

const ADAPTERS: Record<string, AtsAdapter> = {
  greenhouse: greenhouseAdapter,
  lever: leverAdapter,
  ashby: ashbyAdapter,
};

interface Company {
  name: string;
  atsPlatform: string | null;
  boardUrl: string | null;
  mode: string;
}

interface Args {
  company?: string;
  jobUrl?: string;
  role?: string;
  jobDescription?: string;
  submit: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { submit: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--company") args.company = argv[++i];
    else if (argv[i] === "--job-url") args.jobUrl = argv[++i];
    else if (argv[i] === "--role") args.role = argv[++i];
    else if (argv[i] === "--submit") args.submit = true;
    else if (argv[i] === "--job-description") args.jobDescription = argv[++i];
    else if (argv[i] === "--job-description-file") args.jobDescription = readFileSync(argv[++i], "utf-8");
  }
  return args;
}

function toApplicantData(profile: Profile, resumePath: string, coverLetterPath: string): ApplicantData {
  const [firstName, ...rest] = profile.name.split(" ");
  return {
    firstName,
    lastName: rest.join(" ") || firstName,
    fullName: profile.name,
    email: profile.email,
    phone: profile.phone,
    linkedin: profile.links.linkedin,
    github: profile.links.github,
    resumePath,
    coverLetterPath,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.company || !args.jobUrl) {
    console.error(
      "Usage: npm run apply -- --company <name> --job-url <url> [--role <role>] " +
        "[--job-description <text> | --job-description-file <path>] [--submit]"
    );
    process.exitCode = 1;
    return;
  }

  const { companies } = JSON.parse(readFileSync("data/companies.json", "utf-8")) as { companies: Company[] };
  const company = companies.find((c) => c.name.toLowerCase() === args.company!.toLowerCase());

  if (!company) {
    console.error(`Unknown company "${args.company}". Check data/companies.json.`);
    process.exitCode = 1;
    return;
  }

  if (company.mode !== "auto" || !company.atsPlatform || !ADAPTERS[company.atsPlatform]) {
    console.error(
      `${company.name} is mode:"${company.mode}" (atsPlatform: ${company.atsPlatform ?? "unverified"}). ` +
        `The auto-apply lane only runs for verified Greenhouse/Lever/Ashby boards — this company needs a ` +
        `human to draft and submit manually (see the Phase 4 assisted review queue in CLAUDE.md).`
    );
    process.exitCode = 1;
    return;
  }

  const adapter = ADAPTERS[company.atsPlatform];
  const profile = JSON.parse(readFileSync("data/profile.json", "utf-8")) as Profile;
  const role = args.role ?? profile.targetRoles[0];

  if (!profile.links.linkedin || !profile.links.github) {
    console.warn("Warning: profile.json links.linkedin/github are blank — those fields will be left empty on the form.");
  }

  const tailoring = args.jobDescription
    ? await tailorApplication(profile, { company: company.name, role, jobDescription: args.jobDescription })
    : undefined;
  if (tailoring) {
    console.log(`Tailored resume — selected projects: ${tailoring.projectSelection.map((p) => p.projectName).join(", ") || "(none matched)"}`);
  }

  const { resumePath, coverLetterPath } = await renderApplicationDocs({ company: company.name, role, tailoring });
  const applicant = toApplicantData(profile, resumePath, coverLetterPath);

  console.log(`Filling ${company.name} (${adapter.platform}) application at ${args.jobUrl} ${args.submit ? "[will attempt submit]" : "[dry run]"}...`);

  const result = await applyToJob(adapter, args.jobUrl, applicant, { submit: args.submit, companyName: company.name });

  console.log(`Filled fields: ${result.filled.join(", ") || "(none matched)"}`);
  if (result.skipped.length) console.log(`Skipped (voluntary self-ID questions, left blank): ${result.skipped.join(", ")}`);
  if (result.unfilledRequired.length) console.log(`Unfilled required fields needing human review: ${result.unfilledRequired.join(", ")}`);
  if (result.captchaDetected) console.log("Captcha detected on this form — automated submit was refused even if --submit was passed.");
  console.log(`Screenshot: ${result.screenshotPath}`);
  console.log(result.submitted ? "Submitted." : "Not submitted (dry run, or a safety check blocked it — see above).");

  const prisma = new PrismaClient();
  try {
    await prisma.application.upsert({
      where: { company_role_jobUrl: { company: company.name, role, jobUrl: args.jobUrl } },
      create: {
        company: company.name,
        role,
        source: adapter.platform,
        jobUrl: args.jobUrl,
        mode: "auto",
        status: result.submitted ? "submitted" : "drafted",
        resumeVersion: resumePath,
        coverLetterVersion: coverLetterPath,
        appliedAt: result.submitted ? new Date() : null,
        notes: [
          `screenshot: ${result.screenshotPath}`,
          result.unfilledRequired.length ? `unfilled: ${result.unfilledRequired.join("; ")}` : null,
          result.captchaDetected ? "captcha detected" : null,
        ]
          .filter(Boolean)
          .join(" | "),
      },
      update: {
        status: result.submitted ? "submitted" : "drafted",
        resumeVersion: resumePath,
        coverLetterVersion: coverLetterPath,
        appliedAt: result.submitted ? new Date() : undefined,
        lastStatusAt: new Date(),
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
