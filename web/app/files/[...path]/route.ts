import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const OUTPUT_ROOT = path.resolve(process.cwd(), "..", "output");

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;

  // Resolve and confirm the result stays inside OUTPUT_ROOT before touching the filesystem —
  // segments come from the URL and must never be trusted to stay within bounds on their own.
  const resolved = path.resolve(OUTPUT_ROOT, ...segments);
  if (!resolved.startsWith(OUTPUT_ROOT + path.sep)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    await stat(resolved);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const data = await readFile(resolved);
  const contentType = resolved.endsWith(".pdf") ? "application/pdf" : resolved.endsWith(".png") ? "image/png" : "application/octet-stream";

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${path.basename(resolved)}"`,
    },
  });
}
