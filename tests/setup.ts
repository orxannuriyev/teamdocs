import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { beforeEach, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Tests call the real route handlers against a real Postgres, running in-process (PGlite) and
 * built from the same migration files as production. Only the database connection and Next's
 * request-scoped cookie store are replaced.
 */
process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-characters";

const cookieJar = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name: string, value: string) => void cookieJar.set(name, value),
    delete: (name: string) => void cookieJar.delete(name),
  }),
}));

vi.mock("@/server/db", async () => {
  const postgres = new PGlite();
  const migrations = path.resolve("prisma/migrations");
  for (const entry of readdirSync(migrations, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      await postgres.exec(readFileSync(path.join(migrations, entry.name, "migration.sql"), "utf8"));
    }
  }
  return { db: new PrismaClient({ adapter: new PrismaPGlite(postgres) }) };
});

beforeEach(async () => {
  cookieJar.clear();
  const { db } = await import("@/server/db");
  await db.user.deleteMany(); // Documents and shares cascade.
});
