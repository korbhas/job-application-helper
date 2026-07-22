import { z } from "zod";
import type { Profile } from "../render/profile-to-html.js";
import type { TailoringRequest, TailoringResult, ProjectSelection } from "./types.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
// Large, general-purpose free-tier model on OpenRouter as of 2026-07-22 (1M context).
// Free-model availability on OpenRouter changes over time — override with OPENROUTER_MODEL
// if this one is retired; check https://openrouter.ai/models?max_price=0 for current options.
const DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

const TailoringSchema = z.object({
  projectSelection: z.array(
    z.object({
      projectName: z.string(),
      bulletIndices: z.array(z.number().int()),
    })
  ),
  emphasizedSkills: z.array(z.string()),
  summaryLine: z.string(),
  coverLetterBody: z.string(),
});

const SYSTEM_PROMPT = `You are tailoring a resume and cover letter for a junior/graduate software engineering job application.

You will be given the candidate's full profile as JSON and a job description. Your job is to:
1. Pick which of the candidate's existing projects are most relevant, and in what order.
2. For each selected project, pick which of its EXISTING bullet points (by index) to include, in the order they should appear.
3. Pick which of the candidate's EXISTING skills to emphasize.
4. Write a one-line resume summary and a cover letter body.

HARD CONSTRAINT — do not violate this under any circumstance: every project name, bullet, and skill you reference MUST be copied exactly from the profile JSON you were given. You may select, reorder, and omit — you may NEVER invent, exaggerate, embellish with unstated metrics, or imply experience, tools, employers, or credentials that are not explicitly present in the profile JSON. The cover letter prose must only make claims that are directly traceable to a fact in the profile JSON — no invented team sizes, no invented outcomes, no invented years of experience.

If the job description asks for something the profile doesn't cover, do not fabricate coverage — simply don't claim it.

Respond with ONLY a single JSON object, no markdown code fences, no commentary before or after it, matching exactly this shape:
{
  "projectSelection": [{ "projectName": string, "bulletIndices": number[] }],
  "emphasizedSkills": string[],
  "summaryLine": string,
  "coverLetterBody": string
}`;

function buildUserPrompt(profile: Profile, req: TailoringRequest): string {
  return `Candidate profile (JSON, source of truth — every claim you make must trace back to this):
${JSON.stringify(profile, null, 2)}

Job posting:
Company: ${req.company}
Role: ${req.role}
Description:
${req.jobDescription}

Produce the tailoring selection and cover letter body per the system instructions. Respond with ONLY the JSON object.`;
}

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`OpenRouter response did not contain a JSON object:\n${text.slice(0, 500)}`);
  }
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (err) {
    throw new Error(`Failed to parse JSON from OpenRouter response: ${(err as Error).message}\n${text.slice(0, 500)}`);
  }
}

/** Drops any project/skill reference that doesn't trace back to an exact match in profile.json. */
function validateAgainstProfile(result: TailoringResult, profile: Profile): TailoringResult {
  const projectsByName = new Map(profile.projects.map((p) => [p.name, p]));
  const allSkills = new Set(Object.values(profile.skills).flat());

  const projectSelection: ProjectSelection[] = result.projectSelection
    .filter((sel) => projectsByName.has(sel.projectName))
    .map((sel) => {
      const project = projectsByName.get(sel.projectName)!;
      const bulletIndices = sel.bulletIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < project.bullets.length);
      return { projectName: sel.projectName, bulletIndices };
    })
    .filter((sel) => sel.bulletIndices.length > 0);

  const emphasizedSkills = result.emphasizedSkills.filter((s) => allSkills.has(s));

  return { ...result, projectSelection, emphasizedSkills };
}

export async function tailorApplication(profile: Profile, req: TailoringRequest): Promise<TailoringResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set. Add it to .env before running the tailoring engine.");

  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;

  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(profile, req) },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`OpenRouter request failed (${response.status} ${response.statusText}) using model "${model}": ${body.slice(0, 500)}`);
  }

  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error(`OpenRouter response had no message content: ${JSON.stringify(data).slice(0, 500)}`);

  const parsed = TailoringSchema.parse(extractJson(content));
  return validateAgainstProfile(parsed, profile);
}
