import { sourceJobs } from "./source/source.js";

function parseArgs(argv: string[]): { minFit: number } {
  let minFit = 20;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--min-fit") minFit = Number(argv[++i]);
  }
  return { minFit };
}

async function main() {
  const { minFit } = parseArgs(process.argv.slice(2));
  console.log(`Sourcing new openings from confirmed Greenhouse/Ashby boards (min fit score: ${minFit})...`);

  const results = await sourceJobs({ minFit });
  const inserted = results.filter((r) => r.inserted);
  const skipped = results.filter((r) => !r.inserted);

  console.log(`\nChecked all Greenhouse/Ashby boards; ${results.length} new junior-friendly posting(s) not already tracked.`);
  for (const r of inserted) console.log(`  [added, fit ${r.fitScore}] ${r.company} — ${r.title}`);
  for (const r of skipped) console.log(`  [skipped, fit ${r.fitScore} < ${minFit}] ${r.company} — ${r.title}`);

  console.log(
    `\n${inserted.length} added to the tracker with status "sourced". Review and generate drafts for them in ` +
      `the dashboard (npm run dashboard) or inspect with npm run prisma:studio.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
