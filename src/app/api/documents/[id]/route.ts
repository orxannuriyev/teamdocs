import { z } from "zod";
import { parseBody, userRoute } from "@/server/api";
import { db } from "@/server/db";
import {
  getDocumentForUser,
  renameDocument,
  titleSchema,
  toDocumentDetail,
} from "@/server/documents";

type Params = { id: string };

const renameSchema = z.object({ title: titleSchema });

export const GET = userRoute<Params>(async ({ user, params }) => {
  const document = await getDocumentForUser(user.id, params.id, "read");
  return Response.json({ document: toDocumentDetail(document) });
});

export const PATCH = userRoute<Params>(async ({ request, user, params }) => {
  const { id } = await getDocumentForUser(user.id, params.id, "write");
  const { title } = await parseBody(request, renameSchema);
  return Response.json({ document: await renameDocument(id, title) });
});

export const DELETE = userRoute<Params>(async ({ user, params }) => {
  const { id } = await getDocumentForUser(user.id, params.id, "owner");
  await db.document.delete({ where: { id } });
  return new Response(null, { status: 204 });
});
