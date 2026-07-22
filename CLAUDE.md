# job-application-agent

A personal agent that finds, tailors for, and applies to junior/graduate SDE roles on
behalf of Bhaskar Jyoti Hazarika. This file is the working doc for any Claude session
picking up this repo — what's built, how it's structured, and what's next.

## Automation policy (mixed auto / assisted) — the core invariant

- `mode: "auto"` — ATS-native boards (Greenhouse/Lever/Ashby) with a **verified**
  careers page. The agent may fill and submit directly.
- `mode: "assisted"` — LinkedIn, Indeed, Glassdoor, or any company whose ATS isn't
  confirmed. The agent drafts the tailored resume/cover letter and fills the form,
  but a **human clicks submit**. These platforms' ToS prohibit automated submission
  and actively detect bots — auto-submitting there risks account bans.
- Default is always `assisted` until a company's board is explicitly verified. Never
  flip a company to `auto` on a guess.
- Even in `auto` mode, `npm run apply` only ever clicks submit when `--submit` is
  passed explicitly, AND no unmapped required fields remain, AND no captcha was
  detected on the form. Otherwise it fills + screenshots and stops — treat a real
  (non-dry-run) submission as a hard-to-reverse action.

## Architecture

```
data/profile.json       Single source of truth for tailoring. Every resume bullet,
                         skill, and cover-letter claim the agent generates must trace
                         back to a fact in here — never invent experience.
data/companies.json      Target company list. atsPlatform/boardUrl/mode per company,
                         verified 2026-07-22 (see Phase 2 notes below).
prisma/schema.prisma     SQLite `Application` table — one row per application,
                         deduped on (company, role, jobUrl). status lifecycle:
                         drafted -> submitted -> interviewing -> rejected/ghosted -> offer
src/check-setup.ts       Sanity check: profile/companies load, DB reachable (`npm run check`)
src/render/
  profile-to-html.ts     Pure functions: Profile (+ optional tailoring selection) ->
                         resume HTML / cover-letter HTML.
  render-resume.ts       Renders those to PDF via headless Chromium (`npm run render-resume`).
                         Untailored by default; accepts a tailoring result from src/tailor/.
src/tailor/
  types.ts               TailoringRequest / TailoringResult shapes.
  tailor.ts              Calls an LLM via OpenRouter (not the Anthropic API — see Phase 3
                         notes) to select/reorder existing projects+bullets+skills and
                         write a cover letter body, then strips anything that doesn't
                         trace back to an exact match in profile.json.
src/tailor-cli.ts        CLI entrypoint (`npm run tailor`) for tailoring standalone,
                         independent of the auto-apply lane.
src/ats/
  types.ts               Shared AtsAdapter / ApplicantData / ApplyResult types.
  fill-common.ts          Generic form-filling engine used by all three adapters —
                         matches fields by stable CSS selector first, label-text
                         regex second; detects captchas; flags unmapped required
                         fields; never touches EEO/self-ID questions.
  greenhouse.ts, lever.ts, ashby.ts   Per-platform field maps + apply-URL rules,
                         each verified against one live posting (see comments in file).
  apply.ts               Orchestrator: navigate, fill, screenshot, gate + attempt submit.
src/apply.ts             CLI entrypoint (`npm run apply`) wiring companies.json ->
                         adapter -> renderer -> Prisma Application upsert.
output/                  Gitignored. Rendered resumes/cover letters + application
                         screenshots land here.
web/                     Next.js App Router dashboard (Phase 4) — separate project,
                         own package.json/node_modules. See Phase 4 notes below for
                         why it's structured this way instead of one shared project.
```

The `src/` CLIs are the core; `web/` is a thin review UI on top of the same
`prisma/dev.db` file and `data/*.json`, run as a second, independent Next.js
project (see Phase 4).

## Status

**Phase 1 (done):** data layer — profile facts, starter company list, Prisma tracker.
See commit `bc2cd3e`.

**Phase 2 (done):** company verification + Playwright ATS auto-apply lane.

**Phase 3 (done):** tailoring engine — per-listing resume/cover-letter generation.

**Phase 4 (done):** assisted review queue — Next.js dashboard for drafting,
reviewing, and status-tracking assisted-mode applications.

## Phase 2: what was built and what was learned

### Company verification (`data/companies.json`)
All 18 companies researched 2026-07-22. Result — 8 confirmed ATS-native, `mode: "auto"`:

| Company | ATS | 
|---|---|
| Razorpay, Groww, Postman, Innovaccer, Vercel | Greenhouse |
| Notion, Ramp, Linear | Ashby |

The other 10 (Swiggy, CRED, Freshworks, Chargebee, BrowserStack, Zoho, Flipkart,
Uber, Stripe, Rippling) run in-house ATS, Workday, Oracle HCM, or SmartRecruiters —
none of which the auto-apply lane targets, so they stay `mode: "assisted"`. Notes on
each are in `companies.json`'s `verifyNotes` field. **No company in the current list
is on Lever** — the Lever adapter exists for whenever one is added, but is untested
against a real 18-list company (it was verified against a public Lever posting
unrelated to this list; see `src/ats/lever.ts`).

Re-verify periodically — companies migrate ATS platforms without notice.

### The auto-apply lane (`src/ats/*`, `src/apply.ts`)

`npm run apply -- --company <name> --job-url <url> [--role <role>] [--submit]`

- Refuses to run at all if the company's `mode !== "auto"`.
- Renders a fresh resume + cover letter from `profile.json` (via `render-resume.ts`)
  before filling anything.
- Fills fields using **stable selectors first** (e.g. Greenhouse's `#first_name`,
  Ashby's `#_systemfield_email`), falling back to **label-text regex** for
  per-job custom questions, which get dynamic element ids on every platform tested.
- **Never fills voluntary self-identification questions** (gender, ethnicity,
  veteran/disability status, sexual orientation, pronouns) — profile.json has no
  such data and these are legally sensitive disclosures; the engine detects and
  explicitly skips them rather than leaving that to chance.
- Scans for any other field still empty whose label is marked required (`*` /
  "required") after filling — these are reported as `unfilledRequired` and **block**
  `--submit` regardless of the flag, since they're usually per-job screening
  questions (work authorization, visa sponsorship, location eligibility, "how did
  you hear about us") that need a human's actual answer.
- Detects reCAPTCHA/hCaptcha on the form and **blocks `--submit`** if found — an
  automated click on a captcha-guarded submit button can be silently rejected or
  flagged as bot traffic by the ATS's own defenses, so success can't be assumed.
  (Lever and Ashby forms both embed a hidden captcha field even when it's not
  visibly challenging the user — see comments in `lever.ts`/`ashby.ts`.)
- Every run writes/updates one `Application` row keyed on `(company, role, jobUrl)`,
  with a screenshot path and a `notes` summary of anything left for human review.

**Non-obvious bug fixed during build:** Ashby/Lever render their form client-side
after page load, on no fixed schedule — a blind `waitForTimeout` flaked (fields
present after 2s sometimes, not other times). Fixed by actively waiting for real
form inputs to mount (`waitForFunction` polling `document.querySelectorAll(...)`)
instead of sleeping a fixed duration. Same class of bug bit captcha detection
(iframe loads asynchronously) — it's now checked once after fill, and re-checked
immediately before the submit click.

**In practice**, given the required-question and captcha gating above, expect
`npm run apply` to land in "filled + screenshotted, not submitted" state most of
the time even for `auto` companies — that's the intended conservative behavior,
not a bug. A human should review the screenshot before ever adding `--submit`.

### Known gaps
`data/profile.json.links` (LinkedIn/GitHub) — filled in 2026-07-22.

## Phase 3: tailoring engine

`npm run tailor -- --company <name> --role <title> (--job-description <text> | --job-description-file <path>)`

Also wired into the auto-apply lane: `npm run apply` accepts the same
`--job-description(-file)` flags and, when given, tailors before rendering
instead of using the generic Phase 2 PDF.

**Provider: OpenRouter, not the Anthropic API — explicit user decision.** The
tailoring engine calls `https://openrouter.ai/api/v1/chat/completions` directly
via `fetch` (no SDK dependency), authenticated with `OPENROUTER_API_KEY`, using
a free-tier model (`OPENROUTER_MODEL`, defaults to a large free general-purpose
model — check that it's still live at
[openrouter.ai/models?max_price=0](https://openrouter.ai/models?max_price=0),
since free-tier lineups change). If a future session is asked to touch this
file, do not "fix" it by swapping in the Anthropic SDK — that was a deliberate
provider choice, not an oversight.

**How invention is prevented, structurally, not just by asking nicely:**
- The system prompt gives one hard constraint: every project/bullet/skill
  referenced must be copied exactly from the profile JSON provided; selecting,
  reordering, and omitting is fine, inventing or embellishing is not.
- The model is asked to return **structured selections** (project names +
  bullet *indices* into the existing bullets array), not freely rewritten
  resume text — there's no bullet text for it to hallucinate into.
- After parsing, `validateAgainstProfile()` in `tailor.ts` drops any
  `projectName` that isn't an exact match in `profile.json`, any
  `bulletIndices` entry out of range for that project, and any
  `emphasizedSkills` entry not present in `profile.json.skills`. This runs
  regardless of how well the model followed instructions — it's a hard filter,
  not a trust exercise.
- The cover letter body is free text (inherently, since prose can't be
  index-selected) and is grounded only by the system-prompt constraint — there
  is no structural guarantee there. Spot-check new cover letters against
  `profile.json` before sending, especially on a different/weaker free model.
- `renderResumeHtml()` never drops a project the tailoring selection omitted —
  omitted projects are appended after the selected ones with all their
  bullets, so tailoring can only reorder/emphasize, never hide real experience.

**Free-model caveat:** unlike Claude, free OpenRouter models vary widely in
instruction-following quality and don't reliably support the API's native
JSON-schema response format across providers, so `tailor.ts` doesn't rely on
`response_format` — it prompts for pure JSON and extracts/parses the first
`{...}` block, then validates the shape with `zod`. If a particular free model
produces unparseable output, the error message includes the raw response
for debugging; try a different `OPENROUTER_MODEL` rather than assuming a bug.

## Phase 4: assisted review queue (`web/`)

**GUI choice: Next.js App Router — explicit user decision** (offered a
zero-dependency Express+HTML option first; the user chose Next.js). Run it
with `npm run dashboard` from the repo root (or `cd web && npm run dev`
directly) — defaults to `http://localhost:3000`.

**Why `web/` is a separate project, not folded into the root one:**
- The root project is CLI-oriented: `tsconfig.json` uses `moduleResolution:
  "nodenext"` with `.js`-suffixed relative imports, run via `tsx`. Next.js
  wants `moduleResolution: "bundler"`, its own JSX/React setup, and manages
  its own `tsconfig.json` (it auto-edits it — see the file, that wasn't hand
  authored). Merging the two under one tsconfig fights both toolchains.
- `web/` has its own `package.json`, `node_modules`, and lockfile — install
  with `npm install` inside `web/` (or `npm run dashboard:install` from root)
  before first run.

**How it talks to the rest of the project (both deliberate boundary choices):**
- **Data access — `better-sqlite3` directly (`web/lib/db.ts`), not a second
  Prisma client.** Getting a second `@prisma/client` generated correctly
  against the same `prisma/schema.prisma` from a sibling project added real
  complexity for zero benefit here — the `Application` table is small and the
  queries are simple hand-written SQL. Timestamps are written as
  `.toISOString()` to match the format Prisma itself writes, so both sides of
  the app read/write the same table consistently.
- **Creating a draft — shells out to `npm run tailor -- ... --json` as a
  subprocess (`web/app/actions.ts`), not a direct TS import of
  `src/tailor/tailor.ts`.** `src/` and `web/` are different module-resolution
  worlds (see above); importing across that boundary would fight the bundler.
  Shelling out reuses the exact, already-verified CLI code path instead.
  `tailor-cli.ts` grew a `--json` flag for this: it's the only line printed to
  stdout in that mode, machine-parsed by the Server Action.
- **Serving PDFs — `web/app/files/[...path]/route.ts`** resolves the
  requested path against `output/` and rejects (404) anything that resolves
  outside it — the path segments come straight from the URL and must never be
  trusted before that check.

**What's in the UI:**
- `/` — dashboard: every `Application` row, mode badge, status badge, a
  status+notes update form (posts to a Server Action, works with JS off), and
  links to the generated resume/cover-letter PDFs.
- `/new` — draft form: company (autocomplete from `data/companies.json`),
  role, job URL, job description. Submitting runs the real tailoring engine
  (can take up to ~1–2 minutes depending on the model) and lands a new
  `drafted` row.
- This UI **never submits anything anywhere** — for assisted-mode companies
  that's exactly the point (a human still does the actual submission); it
  will also happily draft for an `auto` company if you want to review before
  ever touching `npm run apply --submit`.

Verified end-to-end during development: real form submission via a headless
browser (Next Server Actions aren't a plain HTML POST, so `curl` can't drive
them — Playwright was used instead), confirming a real OpenRouter tailoring
call, PDF generation, DB row creation, status update, and the path-traversal
guard on the file route. Test data was cleaned up afterward.

## Later phases (backlog, not yet planned in detail)

5. **Sourcing + fit scoring** — pull new listings daily, score against
   `targetRoles`, skip low-fit ones automatically.
6. **Tracking dashboard** — response-rate summary, follow-up reminders for
   anything silent >2 weeks, using the `Application` table already in place.

## Setup

```bash
npm install
npx playwright install chromium   # headless browser for PDF render + ATS automation
cp .env.example .env              # fill in OPENROUTER_API_KEY to use the tailoring engine
npx prisma migrate dev
npm run check

npm run dashboard:install         # one-time: installs web/'s own dependencies
npm run dashboard                 # starts the review-queue UI at localhost:3000
```

`npm run prisma:studio` opens a visual browser on the tracking DB.

Note: this environment's OS isn't in Playwright's officially supported list, so
`playwright install chromium --with-deps` fails (needs sudo for system packages
that aren't actually missing here). Plain `npx playwright install chromium`
works fine — verified by launching headless Chromium and by real dry-runs
against live Greenhouse/Ashby job postings.

## Working rules for future sessions

- Never write resume/cover-letter content that isn't traceable to `data/profile.json`.
- The tailoring engine uses OpenRouter (`OPENROUTER_API_KEY`/`OPENROUTER_MODEL`),
  not the Anthropic API — this was an explicit user decision, don't switch it back.
- `web/` is Next.js (also an explicit user decision) and is intentionally kept
  as a separate project from the root CLI toolchain — don't try to merge them
  into one `tsconfig.json`/`package.json` or replace the `better-sqlite3` /
  subprocess boundaries with direct cross-project TS imports.
- Never flip a company's `mode` to `"auto"` without a confirmed `boardUrl` on a
  known ATS platform (Greenhouse/Lever/Ashby).
- Never auto-fill voluntary self-identification/EEO questions — leave them for
  the human, even if a form marks them required.
- Treat real (non-dry-run) application submission as a hard-to-reverse action —
  confirm with the user before running with `--submit`, and never loop/batch-submit
  unattended across companies.
