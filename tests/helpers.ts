import { EMPTY_CONTENT } from "@/server/content";
import { db } from "@/server/db";
import { createDocument } from "@/server/documents";
import { endSession, startSession } from "@/server/session";

export async function createUser(name: string, passwordHash = "unused") {
  return db.user.create({
    data: { name, email: `${name.toLowerCase()}@test.example`, passwordHash },
  });
}

/** Makes the following requests as this user, or signed out when null. */
export async function actAs(user: { id: string } | null) {
  if (user) await startSession(user.id);
  else await endSession();
}

export async function createTestDocument(ownerId: string, title = "Plan") {
  return createDocument(ownerId, title, EMPTY_CONTENT);
}

export async function share(documentId: string, userId: string, role: "EDITOR" | "VIEWER" = "EDITOR") {
  await db.documentShare.create({ data: { documentId, userId, role } });
}

type Handler<P> = (request: Request, context: { params: Promise<P> }) => Promise<Response>;

/** Calls a route handler and returns the status with the parsed JSON body. */
export async function call<P>(
  handler: Handler<P>,
  params: P,
  init: { method?: string; json?: unknown; form?: FormData } = {},
) {
  const request = new Request("http://test.local/api", {
    method: init.method ?? (init.json === undefined && !init.form ? "GET" : "POST"),
    body: init.form ?? (init.json === undefined ? undefined : JSON.stringify(init.json)),
  });
  const response = await handler(request, { params: Promise.resolve(params) });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

export const doc = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});
