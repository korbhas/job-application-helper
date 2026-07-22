"use server";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { upsertApplication, updateStatus } from "@/lib/db";
import { listCompanies } from "@/lib/companies";

const execFileAsync = promisify(execFile);
const repoRoot = path.join(process.cwd(), "..");

interface TailorCliResult {
  resumePath: string;
  coverLetterPath: string;
  tailoringPath: string;
  tailoring: {
    projectSelection: Array<{ projectName: string; bulletIndices: number[] }>;
    emphasizedSkills: string[];
    summaryLine: string;
    coverLetterBody: string;
  };
}

/**
 * Runs the existing, already-verified tailor CLI as a subprocess rather than
 * importing src/tailor/tailor.ts directly — this project's core (src/) is a
 * NodeNext-resolution CLI toolchain and the web app is a separate bundler-mode
 * Next.js project; shelling out to the CLI avoids cross-toolchain module
 * resolution issues and reuses the exact code path already tested end-to-end.
 */
export async function createDraftAction(formData: FormData) {
  const company = String(formData.get("company") ?? "").trim();
  const role = String(formData.get("role") ?? "").trim();
  const jobUrl = String(formData.get("jobUrl") ?? "").trim();
  const jobDescription = String(formData.get("jobDescription") ?? "").trim();

  if (!company || !role || !jobUrl || !jobDescription) {
    throw new Error("Company, role, job URL, and job description are all required.");
  }

  const { stdout } = await execFileAsync(
    "npx",
    ["tsx", "src/tailor-cli.ts", "--company", company, "--role", role, "--job-description", jobDescription, "--json"],
    { cwd: repoRoot, timeout: 120_000, maxBuffer: 10 * 1024 * 1024 }
  );

  const lastLine = stdout.trim().split("\n").pop();
  if (!lastLine) throw new Error("Tailoring CLI produced no output.");
  const result = JSON.parse(lastLine) as TailorCliResult;

  const companyRecord = listCompanies().find((c) => c.name.toLowerCase() === company.toLowerCase());

  upsertApplication({
    company,
    role,
    jobUrl,
    mode: companyRecord?.mode ?? "assisted",
    source: companyRecord?.atsPlatform ?? "assisted",
    resumeVersion: result.resumePath,
    coverLetterVersion: result.coverLetterPath,
  });

  revalidatePath("/");
  redirect("/");
}

export async function updateStatusAction(formData: FormData) {
  const id = Number(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  if (!id || !status) throw new Error("Missing id or status.");

  updateStatus(id, status, notes);
  revalidatePath("/");
}
