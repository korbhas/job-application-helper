import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  // web/ is a self-contained project with its own lockfile — tell Next not to
  // walk up into the repo root's lockfile when inferring the workspace root.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
