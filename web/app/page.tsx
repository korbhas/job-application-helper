import { listApplications } from "@/lib/db";
import { updateStatusAction, generateDraftFromSourcedAction } from "./actions";

const STATUSES = ["sourced", "drafted", "submitted", "interviewing", "rejected", "ghosted", "offer"];

function fileHref(absolutePath: string | null): string | null {
  if (!absolutePath) return null;
  const marker = "output/";
  const idx = absolutePath.indexOf(marker);
  if (idx === -1) return null;
  return `/files/${absolutePath.slice(idx + marker.length)}`;
}

export default function DashboardPage() {
  const applications = listApplications();
  const sourced = applications.filter((a) => a.status === "sourced").sort((a, b) => (b.fitScore ?? 0) - (a.fitScore ?? 0));
  const tracked = applications.filter((a) => a.status !== "sourced");

  return (
    <>
      <h1>Application review queue</h1>
      <p className="subhead">
        {applications.length} application{applications.length === 1 ? "" : "s"} tracked. Assisted-mode drafts need a
        human to actually submit — review the resume/cover letter here, submit manually on the company's site, then
        mark it submitted.
      </p>

      {sourced.length > 0 && (
        <>
          <h2 style={{ fontSize: "1.1rem", marginTop: 32 }}>Sourced — needs a decision ({sourced.length})</h2>
          <p className="subhead" style={{ marginBottom: 12 }}>
            Found automatically from Greenhouse/Ashby boards (<code>npm run source</code>), ranked by fit score
            against your profile. Generate a draft for the ones worth pursuing; the rest can just sit here or be
            ignored.
          </p>
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Role</th>
                <th>Fit</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sourced.map((app) => (
                <tr key={app.id}>
                  <td>
                    <strong>{app.company}</strong>
                    <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{app.source}</div>
                  </td>
                  <td>
                    {app.role}
                    {app.jobUrl && (
                      <div>
                        <a href={app.jobUrl} target="_blank" rel="noreferrer" style={{ fontSize: "0.78rem" }}>
                          job posting ↗
                        </a>
                      </div>
                    )}
                  </td>
                  <td>{app.fitScore ?? "—"}</td>
                  <td>
                    <form action={generateDraftFromSourcedAction}>
                      <input type="hidden" name="id" value={app.id} />
                      <button type="submit">Generate draft</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2 style={{ fontSize: "1.1rem", marginTop: 32 }}>Tracked applications ({tracked.length})</h2>

      {tracked.length === 0 ? (
        <div className="empty-state">No applications yet. Start one with "+ New draft" above.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Role</th>
              <th>Mode</th>
              <th>Status &amp; notes</th>
              <th>Documents</th>
            </tr>
          </thead>
          <tbody>
            {tracked.map((app) => {
              const resumeHref = fileHref(app.resumeVersion);
              const coverLetterHref = fileHref(app.coverLetterVersion);
              return (
                <tr key={app.id}>
                  <td>
                    <strong>{app.company}</strong>
                    <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{app.source}</div>
                  </td>
                  <td>
                    {app.role}
                    {app.jobUrl && (
                      <div>
                        <a href={app.jobUrl} target="_blank" rel="noreferrer" style={{ fontSize: "0.78rem" }}>
                          job posting ↗
                        </a>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={app.mode === "auto" ? "mode-auto" : "mode-assisted"}>{app.mode}</span>
                  </td>
                  <td>
                    <div className={`badge badge-${app.status}`}>{app.status}</div>
                    <form action={updateStatusAction} className="status-form" style={{ marginTop: 8 }}>
                      <input type="hidden" name="id" value={app.id} />
                      <select name="status" defaultValue={app.status}>
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input type="text" name="notes" defaultValue={app.notes ?? ""} placeholder="notes" style={{ width: 140 }} />
                      <button type="submit" className="secondary">
                        Update
                      </button>
                    </form>
                  </td>
                  <td className="file-links">
                    {resumeHref && (
                      <a href={resumeHref} target="_blank" rel="noreferrer">
                        Resume
                      </a>
                    )}
                    {coverLetterHref && (
                      <a href={coverLetterHref} target="_blank" rel="noreferrer">
                        Cover letter
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
