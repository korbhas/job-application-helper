import { listCompanies } from "@/lib/companies";
import { createDraftAction } from "../actions";

export default function NewDraftPage() {
  const companies = listCompanies();

  return (
    <>
      <h1>Draft a new application</h1>
      <p className="subhead">
        Runs the tailoring engine against your profile facts and the job description below, renders a resume +
        cover letter PDF, and adds it to the queue as "drafted". This can take up to a minute or two depending on
        the model. Nothing gets submitted anywhere — that part is still on you.
      </p>

      <form action={createDraftAction}>
        <div className="field">
          <label htmlFor="company">Company</label>
          <input list="companies" id="company" name="company" type="text" required placeholder="e.g. Swiggy" />
          <datalist id="companies">
            {companies.map((c) => (
              <option key={c.name} value={c.name}>
                {c.mode} · {c.roleFocus}
              </option>
            ))}
          </datalist>
        </div>

        <div className="field">
          <label htmlFor="role">Role</label>
          <input id="role" name="role" type="text" required placeholder="e.g. Software Development Engineer 1" />
        </div>

        <div className="field">
          <label htmlFor="jobUrl">Job posting URL</label>
          <input id="jobUrl" name="jobUrl" type="url" required placeholder="https://..." />
        </div>

        <div className="field">
          <label htmlFor="jobDescription">Job description</label>
          <textarea id="jobDescription" name="jobDescription" required placeholder="Paste the full job description here..." />
        </div>

        <button type="submit">Generate draft</button>
      </form>
    </>
  );
}
