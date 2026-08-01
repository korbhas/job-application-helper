import Database from "better-sqlite3";
import path from "node:path";

// Shares the exact same SQLite file the CLI/Prisma side of this project uses
// (prisma/dev.db at the repo root). Deliberately not going through a second
// Prisma client here — see CLAUDE.md Phase 4 notes for why.
const dbPath = path.join(process.cwd(), "..", "prisma", "dev.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

export interface Application {
  id: number;
  company: string;
  role: string;
  source: string;
  jobUrl: string | null;
  mode: string;
  status: string;
  fitScore: number | null;
  jobDescription: string | null;
  resumeVersion: string | null;
  coverLetterVersion: string | null;
  appliedAt: string | null;
  lastStatusAt: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export function listApplications(): Application[] {
  return db.prepare(`SELECT * FROM "Application" ORDER BY "updatedAt" DESC`).all() as Application[];
}

export function getApplication(id: number): Application | undefined {
  return db.prepare(`SELECT * FROM "Application" WHERE "id" = ?`).get(id) as Application | undefined;
}

export interface NewApplication {
  company: string;
  role: string;
  source: string;
  jobUrl: string;
  mode: string;
  resumeVersion: string;
  coverLetterVersion: string;
  notes?: string;
}

/** Upserts on the same (company, role, jobUrl) key the CLI side uses, to avoid duplicate drafts. */
export function upsertApplication(data: NewApplication): void {
  const now = new Date().toISOString();
  const existing = db
    .prepare(`SELECT id FROM "Application" WHERE "company" = ? AND "role" = ? AND "jobUrl" = ?`)
    .get(data.company, data.role, data.jobUrl) as { id: number } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE "Application" SET "resumeVersion" = ?, "coverLetterVersion" = ?, "status" = 'drafted', "lastStatusAt" = ?, "updatedAt" = ? WHERE "id" = ?`
    ).run(data.resumeVersion, data.coverLetterVersion, now, now, existing.id);
    return;
  }

  db.prepare(
    `INSERT INTO "Application"
      ("company", "role", "source", "jobUrl", "mode", "status", "resumeVersion", "coverLetterVersion", "notes", "lastStatusAt", "createdAt", "updatedAt")
     VALUES (?, ?, ?, ?, ?, 'drafted', ?, ?, ?, ?, ?, ?)`
  ).run(data.company, data.role, data.source, data.jobUrl, data.mode, data.resumeVersion, data.coverLetterVersion, data.notes ?? null, now, now, now);
}

/** Attaches a generated resume/cover letter to an existing "sourced" row and moves it to "drafted". */
export function attachDraft(id: number, resumeVersion: string, coverLetterVersion: string): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE "Application" SET "resumeVersion" = ?, "coverLetterVersion" = ?, "status" = 'drafted', "lastStatusAt" = ?, "updatedAt" = ? WHERE "id" = ?`
  ).run(resumeVersion, coverLetterVersion, now, now, id);
}

export function updateStatus(id: number, status: string, notes: string | null): void {
  const now = new Date().toISOString();
  const appliedAtClause = status === "submitted" ? `"appliedAt" = COALESCE("appliedAt", @now),` : "";
  db.prepare(
    `UPDATE "Application" SET "status" = @status, "notes" = @notes, ${appliedAtClause} "lastStatusAt" = @now, "updatedAt" = @now WHERE "id" = @id`
  ).run({ status, notes, now, id });
}
