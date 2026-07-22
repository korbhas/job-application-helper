# job-application-agent

A personal agent that helps Bhaskar find, tailor for, and apply to junior/graduate SDE roles.

**Automation policy (mixed):**
- `mode: "auto"` sources (ATS-native — Greenhouse/Lever/Ashby, verified company career pages) — the agent fills and submits directly.
- `mode: "assisted"` sources (LinkedIn, Indeed, Glassdoor, and any unverified company) — the agent drafts the tailored resume/cover letter and fills the form, but a human clicks submit. These platforms' Terms of Service prohibit automated submission and actively detect bots, so auto-submitting there risks account bans.

## Status: Phase 1 complete (data layer)

- [x] `data/profile.json` — structured resume facts, extracted from `Bhaskar_Hazarika_CV-2.pdf`. This is the single source of truth for tailoring: the resume/cover-letter generator must only use facts from here, never invent experience.
- [x] `data/companies.json` — starter list of 18 target companies. **`atsPlatform`/`boardUrl` are unverified placeholders** — every company defaults to `mode: "assisted"` until Phase 2 confirms its real careers page and ATS.
- [x] Prisma + SQLite `Application` tracking table (`prisma/schema.prisma`) — one row per application, dedup'd on `(company, role, jobUrl)`.
- [x] `npm run check` — sanity-checks that profile/companies load and the DB is reachable.

## Known gaps to fill in before Phase 2

- `data/profile.json.links` — LinkedIn and GitHub URLs are blank, fill in.
- `data/companies.json` — verify each company's actual careers page + ATS platform (or replace with the real ones you care about); confirm the 18-company starter list itself.

## Next phases (not yet built)

1. **ATS auto-apply lane** — Playwright-driven form fill + submit for `mode: "auto"` companies (Greenhouse/Lever/Ashby).
2. **Tailoring engine** — Claude-generated per-listing resume bullets + cover letter, sourced only from `profile.json`.
3. **Assisted review queue** — local dashboard/CLI to approve LinkedIn/Indeed/Glassdoor drafts before you submit manually.
4. **Sourcing + fit scoring** — pull new listings daily, score against `targetRoles`, skip low-fit ones automatically.
5. **Tracking dashboard** — response-rate summary, follow-up reminders for anything silent >2 weeks.

## Setup

```bash
npm install
cp .env.example .env   # fill in ANTHROPIC_API_KEY when Phase 2 (tailoring) starts
npx prisma migrate dev
npm run check
```

Inspect the tracking DB visually with `npm run prisma:studio`.
