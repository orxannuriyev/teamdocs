import { z } from "zod";
import { UNTITLED } from "@/lib/limits";
import { parseBody, userRoute } from "@/server/api";
import { EMPTY_CONTENT } from "@/server/content";
import { createDocument, listDocuments, titleSchema } from "@/server/documents";

const createSchema = z.object({ title: titleSchema.default(UNTITLED) });

export const GET = userRoute(async ({ user }) => Response.json(await listDocuments(user.id)));

export const POST = userRoute(async ({ request, user }) => {
  const { title } = await parseBody(request, createSchema);
  const document = await createDocument(user.id, title, EMPTY_CONTENT);
  return Response.json({ document }, { status: 201 });
});
