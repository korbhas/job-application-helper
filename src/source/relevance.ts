// Cheap title-only pre-filter, applied before spending a page-load on the
// listing detail page. Not the final word on relevance — scoreFit() in
// fit-score.ts does that once we have the full listing text; this just avoids
// wasting requests on obviously-unrelated postings.
const SENIOR_PATTERN = /\b(senior|staff|principal|lead|manager|director|architect|vp|head of|sr\.?)\b/i;

// A bare "engineer" in the title is not enough — plenty of non-SWE roles carry
// that word (Customer Success Engineer, Forward Deployed Engineer, Solutions
// Engineer, Security Engineer...). Require "engineer"/"developer" to appear
// near an actual software-engineering qualifier, or a standalone SDE mention.
//
// The optional "development" bridge below exists specifically for "Software
// Development Engineer [I/II/III]" — a common verbatim title format (Amazon
// and others) that the plain qualifier-adjacent-to-developer/engineer check
// missed, since "Development" sits between the qualifier and "Engineer" and
// isn't whitespace/comma/hyphen.
const ENGINEERING_PATTERN =
  /\bsde\b|full.?stack|(software|frontend|front.end|backend|back.end|web)[\s,-]{0,10}(development[\s,-]{0,10})?(developer|engineer)|(developer|engineer)[\s,-]{0,25}(software|frontend|front.end|backend|back.end)/i;

// These read as "engineer" in the title but are customer-facing/GTM/support
// roles, not software engineering ones — exclude regardless of the pattern
// above matching by coincidence.
const NON_ENGINEERING_EXCLUSIONS = /customer success|forward deployed|developer (relations|advocate|success)|solutions engineer|support engineer|sales engineer/i;

export function isJuniorFriendlyTitle(title: string): boolean {
  if (SENIOR_PATTERN.test(title)) return false;
  if (NON_ENGINEERING_EXCLUSIONS.test(title)) return false;
  return ENGINEERING_PATTERN.test(title);
}
