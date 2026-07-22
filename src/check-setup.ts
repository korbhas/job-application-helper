import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";

const prisma = new PrismaClient();

async function main() {
  const profile = JSON.parse(readFileSync("data/profile.json", "utf-8"));
  const companies = JSON.parse(readFileSync("data/companies.json", "utf-8"));
  const applicationCount = await prisma.application.count();

  console.log(`Profile loaded: ${profile.name}`);
  console.log(`Target companies: ${companies.companies.length}`);
  console.log(`Applications tracked so far: ${applicationCount}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
