import { z } from "zod";
import { parseBody, userRoute } from "@/server/api";
import { getDocumentForUser, listShares, shareDocument } from "@/server/documents";

type Params = { id: string };

const shareSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  role: z.enum(["editor", "viewer"], "Choose whether they can edit or only view.").default("editor"),
});

export const GET = userRoute<Params>(async ({ user, params }) => {
  const document = await getDocumentForUser(user.id, params.id, "read");
  return Response.json(await listShares(document));
});

export const POST = userRoute<Params>(async ({ request, user, params }) => {
  const document = await getDocumentForUser(user.id, params.id, "owner");
  const { email, role } = await parseBody(request, shareSchema);
  const person = await shareDocument(document, email, role);
  return Response.json({ person }, { status: 201 });
});
