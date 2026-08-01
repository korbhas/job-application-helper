# job-application-agent

A personal agent that helps Bhaskar find, tailor for, and apply to junior/graduate SDE roles.

**Automation policy (mixed):**
- `mode: "auto"` sources (ATS-native — Greenhouse/Lever/Ashby, verified company career pages) — the agent fills and submits directly.
- `mode: "assisted"` sources (LinkedIn, Indeed, Glassdoor, and any unverified company) — the agent drafts the tailored resume/cover letter and fills the form, but a human clicks submit. These platforms' Terms of Service prohibit automated submission and actively detect bots, so auto-submitting there risks account bans.

## Status: Phase 5 complete (job sourcing + fit scoring)

- [x] `data/profile.json` — structured resume facts. Single source of truth for tailoring — never invent experience beyond what's here.
- [x] `data/companies.json` — 18 target companies, **verified** 2026-07-22: 8 confirmed Greenhouse/Ashby boards (`mode: "auto"`), the rest in-house/Workday/Oracle HCM/SmartRecruiters (`mode: "assisted"`).
- [x] Prisma + SQLite `Application` tracking table (`prisma/schema.prisma`) — one row per application, dedup'd on `(company, role, jobUrl)`.
- [x] `npm run render-resume` — renders resume + cover letter PDF from `profile.json` (generic; tailoring below overrides this).
- [x] `npm run apply -- --company <name> --job-url <url> [--submit]` — Playwright-driven ATS auto-apply for Greenhouse/Lever/Ashby, dry-run by default. See `CLAUDE.md` for how field-filling, captcha detection, and the submit safety gates work.
- [x] `npm run tailor -- --company <name> --role <title> --job-description-file <path>` — per-listing tailored resume/cover letter via an LLM (OpenRouter, free-tier model — not the Anthropic API, see `CLAUDE.md`), with a hard post-validation step that strips anything not traceable to `profile.json`. Also usable via `npm run apply`'s `--job-description(-file)` flags.
- [x] `npm run dashboard` — Next.js review-queue UI (`web/`): draft new applications (runs the tailoring engine), review the generated resume/cover letter, and track status by hand.
- [x] `npm run source [--min-fit N]` — finds new junior-friendly postings on its own from the confirmed Greenhouse/Ashby boards, scores them against your profile, and adds the good ones to the tracker as `sourced`. Review and one-click "Generate draft" for them in the dashboard. See `CLAUDE.md` for the scoring design and why it's Greenhouse/Ashby-only.
- [x] `npm run check` — sanity-checks that profile/companies load and the DB is reachable.

Full details, caveats, and what was learned building each phase: see `CLAUDE.md`.

## Known gaps

- Sourcing only covers the 8 confirmed Greenhouse/Ashby boards — the 10 assisted-mode companies (in-house/Workday/Oracle HCM/SmartRecruiters) still rely on the dashboard's manual "+ New draft" form, since those sites are too heterogeneous to scrape with one shared pattern.

## Next phases (not yet built)

See `CLAUDE.md` for full rationale.

6. **Tracking dashboard** — response-rate summary, follow-up reminders for anything silent >2 weeks.

## Setup

```bash
npm install
npx playwright install chromium   # headless browser for PDF render + ATS automation
cp .env.example .env               # fill in OPENROUTER_API_KEY to use the tailoring engine
npx prisma migrate dev
npm run check

npm run dashboard:install          # one-time: installs web/'s own dependencies
npm run dashboard                  # starts the review-queue UI at localhost:3000
npm run source                     # finds new postings on the confirmed Greenhouse/Ashby boards
```

Inspect the tracking DB visually with `npm run prisma:studio`.
