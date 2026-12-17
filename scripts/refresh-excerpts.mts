/**
 * Recomputes every document's excerpt from its content, after a change to how excerpts are built.
 * Run with: npx tsx scripts/refresh-excerpts.mts (uses DIRECT_URL from .env)
 */
import "dotenv/config";
import { getSchema } from "@tiptap/core";
import { Node } from "@tiptap/pm/model";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { documentExtensions } from "../src/lib/editor-extensions";
import { buildExcerpt } from "../src/server/content";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }) });
const schema = getSchema(documentExtensions);

const documents = await db.document.findMany({ select: { id: true, content: true } });
for (const { id, content } of documents) {
  // Leave updatedAt alone: this isn't an edit.
  await db.$executeRaw`UPDATE "Document" SET excerpt = ${buildExcerpt(Node.fromJSON(schema, content))} WHERE id = ${id}::uuid`;
}
console.log(`Refreshed ${documents.length} excerpts.`);
await db.$disconnect();
