import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseContent } from "../src/server/content";
import { DEMO_DOCUMENTS, DEMO_PASSWORD, DEMO_USERS } from "./demo-data";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

async function seed() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const userIds = new Map<string, string>();

  for (const { name, email } of DEMO_USERS) {
    const user = await db.user.upsert({
      where: { email },
      create: { name, email, passwordHash },
      update: { name, passwordHash },
    });
    userIds.set(email, user.id);
  }
  const idOf = (email: string) => {
    const id = userIds.get(email);
    if (!id) throw new Error(`No demo user with the email ${email}`);
    return id;
  };

  for (const { id, owner, sharedWith, title, content } of DEMO_DOCUMENTS) {
    if (await db.document.findUnique({ where: { id }, select: { id: true } })) continue;
    await db.document.create({
      data: {
        id,
        title,
        ...parseContent(content),
        ownerId: idOf(owner),
        shares: { create: sharedWith.map((email) => ({ userId: idOf(email) })) },
      },
    });
  }
  console.log(`Seeded ${DEMO_USERS.length} users and up to ${DEMO_DOCUMENTS.length} documents.`);
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
