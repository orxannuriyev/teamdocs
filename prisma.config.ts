import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not env(): `prisma generate` runs in CI and on install, where no database is configured.
    url: process.env.DIRECT_URL ?? "",
  },
});
