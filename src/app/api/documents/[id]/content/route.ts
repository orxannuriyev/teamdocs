import { z } from "zod";
import { parseBody, userRoute } from "@/server/api";
import { getDocumentForUser, saveContent } from "@/server/documents";

type Params = { id: string };

const contentSchema = z.object({
  content: z.looseObject({ type: z.literal("doc") }, "The document content is missing."),
  baseVersion: z.int().positive(),
});

export const PUT = userRoute<Params>(async ({ request, user, params }) => {
  const { id } = await getDocumentForUser(user.id, params.id, "write");
  const { content, baseVersion } = await parseBody(request, contentSchema);
  return Response.json({ document: await saveContent(id, content, baseVersion) });
});
