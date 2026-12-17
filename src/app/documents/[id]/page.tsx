import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getDocumentForUser, toDocumentDetail } from "@/server/documents";
import { ApiError } from "@/server/errors";
import { getCurrentUser, requirePageUser } from "@/server/session";
import { DocumentEditor } from "./document-editor";

type Props = { params: Promise<{ id: string }> };

async function loadDocument(id: string) {
  const user = await requirePageUser();
  try {
    return { user, document: toDocumentDetail(await getDocumentForUser(user.id, id, "read")) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await getCurrentUser();
  if (!user) return {};
  try {
    const document = await getDocumentForUser(user.id, (await params).id, "read");
    return { title: document.title };
  } catch {
    return { title: "Document not found" };
  }
}

export default async function DocumentPage({ params }: Props) {
  const { user, document } = await loadDocument((await params).id);

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader user={user} />
      {/* Keyed by id, so opening another document starts with fresh editor state. */}
      <DocumentEditor key={document.id} document={document} />
    </div>
  );
}
