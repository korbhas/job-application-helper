import { listApplications } from "@/lib/db";
import { updateStatusAction } from "./actions";

const STATUSES = ["drafted", "submitted", "interviewing", "rejected", "ghosted", "offer"];

function fileHref(absolutePath: string | null): string | null {
  if (!absolutePath) return null;
  const marker = "output/";
  const idx = absolutePath.indexOf(marker);
  if (idx === -1) return null;
  return `/files/${absolutePath.slice(idx + marker.length)}`;
}

export default function DashboardPage() {
  const applications = listApplications();

  return (
    <>
      <h1>Application review queue</h1>
      <p className="subhead">
        {applications.length} application{applications.length === 1 ? "" : "s"} tracked. Assisted-mode drafts need a
        human to actually submit — review the resume/cover letter here, submit manually on the company's site, then
        mark it submitted.
      </p>

      {applications.length === 0 ? (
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
            {applications.map((app) => {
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
