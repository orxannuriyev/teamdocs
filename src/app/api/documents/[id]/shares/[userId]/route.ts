import { userRoute } from "@/server/api";
import { getDocumentForUser, unshareDocument } from "@/server/documents";

type Params = { id: string; userId: string };

export const DELETE = userRoute<Params>(async ({ user, params }) => {
  const { id } = await getDocumentForUser(user.id, params.id, "owner");
  await unshareDocument(id, params.userId);
  return new Response(null, { status: 204 });
});
