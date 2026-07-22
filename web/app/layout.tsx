import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job Application Agent",
  description: "Assisted-mode application review queue",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <a href="/" className="brand">
            Job Application Agent
          </a>
          <a href="/new" className="new-draft-link">
            + New draft
          </a>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
