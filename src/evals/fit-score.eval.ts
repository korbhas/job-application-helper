// Exact-match eval for scoreFit(). Two layers:
//
// 1. Formula unit checks against a small synthetic profile with a hand-countable
//    keyword set, so the expected score for each case can be computed by hand
//    from the documented weights (60% core / 15% secondary / +25 junior-title
//    bonus) and asserted exactly — pins the weighting itself, independent of
//    whatever is currently in data/profile.json.
// 2. Threshold checks against the real data/profile.json, mirroring the two
//    documented regressions in CLAUDE.md: a near-perfect junior/early-career
//    match must NOT under-rank the way the pre-fix keyword-overlap version did
//    ("Software Engineer, Early Career" scored 14 before the core/secondary
//    split), and an off-stack senior JD full of finance jargon must score low.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoreFit } from "../source/fit-score.js";
import type { Profile } from "../render/profile-to-html.js";

const fixtureProfile: Profile = {
  name: "Test Candidate",
  email: "test@example.com",
  phone: "",
  links: { linkedin: "", github: "" },
  location: { city: "", state: "", country: "", openToRemote: true },
  education: [],
  targetRoles: [],
  yearsOfExperience: 0,
  certifications: [],
  projects: [{ name: "p", tagline: "", dateRange: "", stack: ["docker"], bullets: [] }],
  skills: {
    languages: ["TypeScript", "Python"],
    frameworksAndLibraries: ["React", "Node.js"],
    databases: ["PostgreSQL"],
    toolsAndConcepts: ["Git"],
  },
};
// core keywords (languages + frameworksAndLibraries): typescript, python, react, node.js -> 4
// secondary keywords (databases + toolsAndConcepts + project stack): postgresql, git, docker -> 3

describe("scoreFit formula (synthetic fixture)", () => {
  test("all core + all secondary + junior title -> exactly 100", () => {
    const text = "Looking for a TypeScript/Python engineer using React and Node.js, with PostgreSQL, Git, and Docker experience.";
    assert.equal(scoreFit(fixtureProfile, text, "Software Engineer, Early Career"), 100);
  });

  test("zero keyword overlap + non-junior title -> exactly 0", () => {
    const text = "We need a Rust systems programmer familiar with Kubernetes and gRPC.";
    assert.equal(scoreFit(fixtureProfile, text, "Product Manager"), 0);
  });

  test("all core keywords only -> exactly 60", () => {
    const text = "Requires TypeScript, Python, React, and Node.js.";
    assert.equal(scoreFit(fixtureProfile, text, "Software Engineer"), 60);
  });

  test("all secondary keywords only -> exactly 15", () => {
    const text = "Experience with PostgreSQL, Git, and Docker required.";
    assert.equal(scoreFit(fixtureProfile, text, "Software Engineer"), 15);
  });

  test("junior title bonus only -> exactly 25", () => {
    const text = "We need a Rust systems programmer familiar with Kubernetes and gRPC.";
    assert.equal(scoreFit(fixtureProfile, text, "New Grad Software Engineer"), 25);
  });

  test("half of core keywords -> exactly 30", () => {
    const text = "Requires TypeScript and React experience.";
    assert.equal(scoreFit(fixtureProfile, text, "Software Engineer"), 30);
  });
});

describe("scoreFit regression (real data/profile.json)", () => {
  const profile: Profile = JSON.parse(readFileSync("data/profile.json", "utf-8"));

  test("near-perfect early-career match scores well above the pre-fix regression value (14)", () => {
    const text = `
      We're hiring a Software Engineer, Early Career to join our team.
      You'll work across our TypeScript and JavaScript codebase, building
      features in React and Next.js on the frontend and Node.js/Express on
      the backend, with PostgreSQL as our primary datastore.
    `;
    const score = scoreFit(profile, text, "Software Engineer, Early Career");
    assert.ok(score >= 50, `expected score >= 50, got ${score}`);
  });

  test("off-stack senior JD (finance jargon, no junior title) scores low", () => {
    const text = `
      Senior Software Engineer, Stablecoin Settlement. Deep expertise in
      distributed ledger reconciliation, fraud detection heuristics, and
      regulatory reporting pipelines for cross-border payment rails.
    `;
    const score = scoreFit(profile, text, "Senior Software Engineer, Stablecoin Settlement");
    assert.ok(score < 15, `expected score < 15, got ${score}`);
  });
});
