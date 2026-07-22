import { readFileSync, writeFileSync } from "node:fs";
import { renderApplicationDocs } from "./render/render-resume.js";
import { tailorApplication } from "./tailor/tailor.js";
import type { Profile } from "./render/profile-to-html.js";

try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional — OPENROUTER_API_KEY may already be in the environment
}

interface Args {
  company?: string;
  role?: string;
  jobDescription?: string;
  json: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { json: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--company") args.company = argv[++i];
    else if (argv[i] === "--role") args.role = argv[++i];
    else if (argv[i] === "--job-description") args.jobDescription = argv[++i];
    else if (argv[i] === "--job-description-file") args.jobDescription = readFileSync(argv[++i], "utf-8");
    else if (argv[i] === "--json") args.json = true;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.company || !args.role || !args.jobDescription) {
    console.error(
      "Usage: npm run tailor -- --company <name> --role <title> (--job-description <text> | --job-description-file <path>)"
    );
    process.exitCode = 1;
    return;
  }

  const profile: Profile = JSON.parse(readFileSync("data/profile.json", "utf-8"));

  if (!args.json) console.log(`Tailoring resume/cover letter for ${args.role} at ${args.company}...`);
  const tailoring = await tailorApplication(profile, {
    company: args.company,
    role: args.role,
    jobDescription: args.jobDescription,
  });

  const { resumePath, coverLetterPath } = await renderApplicationDocs({
    company: args.company,
    role: args.role,
    tailoring,
  });

  const tailoringPath = resumePath.replace(/-resume\.pdf$/, "-tailoring.json");
  writeFileSync(tailoringPath, JSON.stringify(tailoring, null, 2));

  if (args.json) {
    // Machine-readable mode for callers (e.g. the web dashboard) that need the
    // file paths back — this is the ONLY line printed to stdout in this mode.
    console.log(JSON.stringify({ resumePath, coverLetterPath, tailoringPath, tailoring }));
    return;
  }

  console.log(`Selected projects: ${tailoring.projectSelection.map((p) => p.projectName).join(", ") || "(none matched)"}`);
  console.log(`Emphasized skills: ${tailoring.emphasizedSkills.join(", ") || "(none matched)"}`);
  console.log(`Resume: ${resumePath}`);
  console.log(`Cover letter: ${coverLetterPath}`);
  console.log(`Tailoring detail: ${tailoringPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
