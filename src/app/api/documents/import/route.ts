import type { ImportResult } from "@/lib/types";
import { userRoute } from "@/server/api";
import { createDocument } from "@/server/documents";
import { ApiError } from "@/server/errors";
import { importFile } from "@/server/import";

export const POST = userRoute(async ({ request, user }) => {
  let file: unknown;
  try {
    file = (await request.formData()).get("file");
  } catch {
    throw new ApiError(400, "invalid_upload", "Send the file as multipart form data.");
  }
  if (!(file instanceof File)) {
    throw new ApiError(400, "missing_file", "Choose a file to import.");
  }

  const { title, content, notes } = await importFile(file);
  const document = await createDocument(user.id, title, content);
  return Response.json({ document, notes } satisfies ImportResult, { status: 201 });
});
