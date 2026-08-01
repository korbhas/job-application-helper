// Exact-match eval for isJuniorFriendlyTitle: a fixed dataset of real-world-shaped
// job titles with a human-judged expected true/false, independent of the regexes
// in relevance.ts. Regression coverage for the two documented bugs in CLAUDE.md —
// the naive /engineer/i check letting non-SWE "engineer" titles through, and
// seniority markers not being excluded — plus new cases so a future edit can't
// silently reopen either.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isJuniorFriendlyTitle } from "../source/relevance.js";

const cases: Array<[title: string, expected: boolean]> = [
  // Should pass: junior/entry-level SWE titles
  ["Software Engineer, Early Career", true],
  ["Software Engineer Intern", true],
  ["Junior Backend Engineer", true],
  ["Graduate Software Engineer", true],
  ["SDE 1", true],
  ["Full Stack Developer", true],
  ["Frontend Engineer", true],
  ["Backend Developer", true],
  ["Software Development Engineer I", true],
  ["Software Development Engineer II", true],
  ["Backend Development Engineer", true],
  ["Web Developer", true],

  // Should fail: seniority markers
  ["Senior Software Engineer", false],
  ["Staff Software Engineer", false],
  ["Principal Engineer", false],
  ["Engineering Manager", false],
  ["Director of Engineering", false],
  ["Lead Backend Engineer", false],
  ["VP of Engineering", false],

  // Should fail: "engineer" in title but not a SWE role (the naive-regex bug)
  ["Customer Success Engineer", false],
  ["Forward Deployed Engineer", false],
  ["Solutions Engineer", false],
  ["Sales Engineer", false],
  ["Developer Advocate", false],
  ["Developer Relations Engineer", false],

  // Should fail: not an engineering role at all
  ["Product Manager", false],
  ["Data Scientist", false],
  ["Technical Recruiter", false],
];

for (const [title, expected] of cases) {
  test(`isJuniorFriendlyTitle(${JSON.stringify(title)}) === ${expected}`, () => {
    assert.equal(isJuniorFriendlyTitle(title), expected);
  });
}
