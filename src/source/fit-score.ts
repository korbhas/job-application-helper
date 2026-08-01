import type { Profile } from "../render/profile-to-html.js";

// languages/frameworksAndLibraries are the terms an actual JD is likely to
// name explicitly (TypeScript, React, Node.js...); databases/toolsAndConcepts
// and per-project stack items are real but narrower/rarer, so they count for
// less. A plain keyword-overlap-over-everything score badly under-ranked an
// almost-exact title match ("Software Engineer, Early Career") during initial
// testing, because the denominator included niche one-off terms (ffmpeg,
// specific project names) that no JD would ever mention — this weighting
// fixes that.
const CORE_SKILL_CATEGORIES = ["languages", "frameworksAndLibraries"];

// Strongest single signal for a 0-years-experience candidate: the posting
// itself says it's junior/entry-level. Title is passed in separately from
// the full listing text so this only counts an explicit title claim, not an
// incidental mention of "graduate" buried in benefits copy.
const JUNIOR_TITLE_PATTERN = /junior|graduate|new grad|entry.level|early career|intern|associate|university grad|\bsde.?1\b/i;

/**
 * Cheap, free, deterministic fit score (0-100). Intentionally not an LLM
 * call — sourcing can surface dozens of postings per run across several
 * boards, and burning an OpenRouter request (even a free one, which still
 * has rate limits) on every single one doesn't scale. The tailoring engine's
 * LLM call only ever runs on the postings a human decides to draft for.
 */
export function scoreFit(profile: Profile, jobText: string, title = ""): number {
  const text = jobText.toLowerCase();

  const coreKeywords = new Set<string>();
  for (const category of CORE_SKILL_CATEGORIES) {
    for (const v of profile.skills[category] ?? []) coreKeywords.add(v.toLowerCase());
  }

  const secondaryKeywords = new Set<string>();
  for (const [category, values] of Object.entries(profile.skills)) {
    if (CORE_SKILL_CATEGORIES.includes(category)) continue;
    for (const v of values) secondaryKeywords.add(v.toLowerCase());
  }
  for (const project of profile.projects) {
    for (const s of project.stack) secondaryKeywords.add(s.toLowerCase());
  }

  const coreMatches = [...coreKeywords].filter((k) => text.includes(k)).length;
  const secondaryMatches = [...secondaryKeywords].filter((k) => text.includes(k)).length;

  const coreScore = coreKeywords.size ? (coreMatches / coreKeywords.size) * 60 : 0;
  const secondaryScore = secondaryKeywords.size ? (secondaryMatches / secondaryKeywords.size) * 15 : 0;
  const juniorTitleBonus = JUNIOR_TITLE_PATTERN.test(title) ? 25 : 0;

  return Math.min(100, Math.round(coreScore + secondaryScore + juniorTitleBonus));
}
