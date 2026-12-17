import { userRoute } from "@/server/api";
import { db } from "@/server/db";

/** Everyone the current user could share a document with. */
export const GET = userRoute(async ({ user }) => {
  const users = await db.user.findMany({
    where: { id: { not: user.id } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
    take: 100,
  });
  return Response.json({ users });
});
