import { readFileSync } from "node:fs";
import path from "node:path";

export interface Company {
  name: string;
  location: string;
  roleFocus: string;
  atsPlatform: string | null;
  boardUrl: string | null;
  mode: string;
}

export function listCompanies(): Company[] {
  const filePath = path.join(process.cwd(), "..", "data", "companies.json");
  const { companies } = JSON.parse(readFileSync(filePath, "utf-8")) as { companies: Company[] };
  return companies;
}
