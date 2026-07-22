export interface Profile {
  name: string;
  email: string;
  phone: string;
  links: { linkedin: string; github: string };
  location: { city: string; state: string; country: string; openToRemote: boolean };
  education: Array<{ institution: string; location: string; degree: string; startDate: string; endDate: string }>;
  targetRoles: string[];
  yearsOfExperience: number;
  projects: Array<{ name: string; tagline: string; dateRange: string; stack: string[]; bullets: string[] }>;
  skills: Record<string, string[]>;
  certifications: Array<{ name: string; issuer: string }>;
}

// Every string below is either a literal profile fact or static boilerplate —
// never invented experience. Per-listing tailoring is a later phase.
const SKILL_LABELS: Record<string, string> = {
  languages: "Languages",
  frameworksAndLibraries: "Frameworks & Libraries",
  databases: "Databases",
  toolsAndConcepts: "Tools & Concepts",
};

const baseStyles = `
  body { font-family: Georgia, "Times New Roman", serif; color: #1a1a1a; margin: 0; padding: 48px 56px; font-size: 11pt; line-height: 1.45; }
  h1 { font-size: 20pt; margin: 0 0 2px; }
  .contact { font-size: 9.5pt; color: #444; margin-bottom: 18px; }
  .contact a { color: #444; text-decoration: none; }
  h2 { font-size: 11.5pt; text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 1px solid #999; margin: 18px 0 8px; padding-bottom: 2px; }
  .entry { margin-bottom: 10px; }
  .entry-title { font-weight: bold; }
  .entry-meta { float: right; font-style: italic; color: #444; font-size: 10pt; }
  .stack { font-size: 9.5pt; color: #555; margin: 2px 0 4px; }
  ul { margin: 4px 0 0; padding-left: 18px; }
  li { margin-bottom: 2px; }
  .skills-row { margin-bottom: 3px; }
  .skills-label { font-weight: bold; }
`;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export interface ResumeTailoring {
  projectSelection: Array<{ projectName: string; bulletIndices: number[] }>;
  emphasizedSkills?: string[];
  summaryLine?: string;
}

/**
 * Reorders projects/bullets per `tailoring` (selected projects with their
 * chosen bullets first, in the given order), but never drops a project the
 * selection omitted — it's appended afterward with all its bullets. This
 * keeps tailoring an emphasis/ordering operation only, never a data-loss one.
 */
function applyProjectTailoring(projects: Profile["projects"], tailoring?: ResumeTailoring): Profile["projects"] {
  if (!tailoring) return projects;

  const byName = new Map(projects.map((p) => [p.name, p]));
  const used = new Set<string>();
  const ordered: Profile["projects"] = [];

  for (const sel of tailoring.projectSelection) {
    const project = byName.get(sel.projectName);
    if (!project || used.has(sel.projectName)) continue;
    used.add(sel.projectName);
    const bullets = sel.bulletIndices.length ? sel.bulletIndices.map((i) => project.bullets[i]).filter((b): b is string => b !== undefined) : project.bullets;
    ordered.push({ ...project, bullets });
  }

  for (const project of projects) {
    if (!used.has(project.name)) ordered.push(project);
  }

  return ordered;
}

function applySkillTailoring(skills: Record<string, string[]>, emphasizedSkills?: string[]): Record<string, string[]> {
  if (!emphasizedSkills?.length) return skills;
  const emphasized = new Set(emphasizedSkills);
  const result: Record<string, string[]> = {};
  for (const [category, values] of Object.entries(skills)) {
    result[category] = [...values].sort((a, b) => Number(emphasized.has(b)) - Number(emphasized.has(a)));
  }
  return result;
}

export function renderResumeHtml(profile: Profile, tailoring?: ResumeTailoring): string {
  const { name, email, phone, links, location, education, targetRoles, certifications } = profile;

  const projects = applyProjectTailoring(profile.projects, tailoring);
  const skills = applySkillTailoring(profile.skills, tailoring?.emphasizedSkills);

  const contactParts = [
    email,
    phone,
    `${location.city}, ${location.state}, ${location.country}${location.openToRemote ? " (open to remote)" : ""}`,
    links.linkedin ? `<a href="${esc(links.linkedin)}">${esc(links.linkedin)}</a>` : null,
    links.github ? `<a href="${esc(links.github)}">${esc(links.github)}</a>` : null,
  ].filter(Boolean);

  const educationHtml = education
    .map(
      (e) => `
      <div class="entry">
        <span class="entry-title">${esc(e.institution)}</span>
        <span class="entry-meta">${esc(e.startDate)} – ${esc(e.endDate)}</span>
        <div>${esc(e.degree)} · ${esc(e.location)}</div>
      </div>`
    )
    .join("");

  const projectsHtml = projects
    .map(
      (p) => `
      <div class="entry">
        <span class="entry-title">${esc(p.name)} — ${esc(p.tagline)}</span>
        <span class="entry-meta">${esc(p.dateRange)}</span>
        <div class="stack">${p.stack.map(esc).join(" · ")}</div>
        <ul>${p.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
      </div>`
    )
    .join("");

  const skillsHtml = Object.entries(skills)
    .map(
      ([key, values]) =>
        `<div class="skills-row"><span class="skills-label">${esc(SKILL_LABELS[key] ?? key)}:</span> ${values.map(esc).join(", ")}</div>`
    )
    .join("");

  const certsHtml = certifications.length
    ? `<h2>Certifications</h2>${certifications.map((c) => `<div class="entry">${esc(c.name)} — ${esc(c.issuer)}</div>`).join("")}`
    : "";

  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${esc(name)} — Resume</title><style>${baseStyles}</style></head>
<body>
  <h1>${esc(name)}</h1>
  <div class="contact">${contactParts.join(" &nbsp;|&nbsp; ")}</div>
  <div class="contact">Target roles: ${targetRoles.map(esc).join(", ")}</div>
  ${tailoring?.summaryLine ? `<p>${esc(tailoring.summaryLine)}</p>` : ""}

  <h2>Education</h2>
  ${educationHtml}

  <h2>Projects</h2>
  ${projectsHtml}

  <h2>Skills</h2>
  ${skillsHtml}

  ${certsHtml}
</body>
</html>`;
}

export function renderCoverLetterHtml(profile: Profile, opts: { company?: string; role?: string; body?: string } = {}): string {
  const { name, email, phone, location } = profile;
  const company = opts.company?.trim();
  const role = opts.role?.trim() || profile.targetRoles[0];
  const dateStr = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const salutation = company ? `Dear ${esc(company)} Hiring Team,` : "Dear Hiring Team,";

  let bodyHtml: string;
  if (opts.body?.trim()) {
    // Tailored body from the tailoring engine — one <p> per blank-line-separated paragraph.
    bodyHtml = opts.body
      .trim()
      .split(/\n{2,}/)
      .map((para) => `<p>${esc(para.trim())}</p>`)
      .join("\n  ");
  } else {
    const opening = company
      ? `I'm writing to apply for the ${esc(role)} position at ${esc(company)}.`
      : `I'm writing to apply for the ${esc(role)} position.`;
    const topProject = profile.projects[0];
    bodyHtml = `<p>${opening} I'm a final-year Computer Science student at ${esc(profile.education[0]?.institution ?? "Tezpur University")}, graduating in ${esc(profile.education[0]?.endDate ?? "2026")}, with hands-on experience building full-stack production systems.</p>
  ${
    topProject
      ? `<p>Most recently, I built <strong>${esc(topProject.name)}</strong> — ${esc(topProject.tagline).toLowerCase()} — using ${topProject.stack.map(esc).join(", ")}. ${esc(topProject.bullets[0] ?? "")}</p>`
      : ""
  }
  <p>I'd welcome the chance to bring that same ownership and attention to detail to your engineering team. My resume is attached with further detail on my projects and skills.</p>`;
  }

  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${esc(name)} — Cover Letter</title><style>${baseStyles}</style></head>
<body>
  <div class="contact">${esc(name)} &nbsp;|&nbsp; ${esc(email)} &nbsp;|&nbsp; ${esc(phone)} &nbsp;|&nbsp; ${esc(location.city)}, ${esc(location.country)}</div>
  <p>${esc(dateStr)}</p>
  <p>${salutation}</p>
  ${bodyHtml}
  <p>Thank you for your time and consideration.</p>
  <p>Sincerely,<br>${esc(name)}</p>
</body>
</html>`;
}
