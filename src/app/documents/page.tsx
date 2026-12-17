import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import { listDocuments } from "@/server/documents";
import { requirePageUser } from "@/server/session";
import { DocumentsView } from "./documents-view";

export const metadata: Metadata = { title: "Documents" };

export default async function DocumentsPage() {
  const user = await requirePageUser();
  const lists = await listDocuments(user.id);

  return (
    <>
      <AppHeader user={user} />
      <DocumentsView user={user} lists={lists} />
    </>
  );
}
