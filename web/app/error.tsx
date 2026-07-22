"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div>
      <h1>Something went wrong</h1>
      <p className="subhead">
        This usually means the tailoring subprocess failed — check that <code>OPENROUTER_API_KEY</code> is set in
        the repo root's <code>.env</code> and that <code>OPENROUTER_MODEL</code> (if set) still exists.
      </p>
      <pre style={{ whiteSpace: "pre-wrap", fontSize: "0.8rem", color: "var(--muted)" }}>{error.message}</pre>
      <button onClick={() => reset()}>Try again</button>
    </div>
  );
}
