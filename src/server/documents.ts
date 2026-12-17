import { z } from "zod";
import type { JSONContent } from "@tiptap/core";
import { MAX_TITLE_LENGTH } from "@/lib/limits";
import type { DocumentDetail, DocumentLists, ShareList } from "@/lib/types";
import { isStorableText, parseContent } from "./content";
import { db } from "./db";
import { ApiError, documentNotFound, forbidden } from "./errors";

const personFields = { select: { id: true, name: true, email: true } } as const;

const summaryFields = {
  id: true,
  title: true,
  excerpt: true,
  updatedAt: true,
  owner: personFields,
  _count: { select: { shares: true } },
} as const;

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Give the document a title.")
  .max(MAX_TITLE_LENGTH, `Titles can be up to ${MAX_TITLE_LENGTH} characters.`)
  .refine(isStorableText, "The title contains unsupported characters.");

/** What a caller needs to do. Each level includes the ones before it. */
export type Access = "read" | "write" | "owner";

/**
 * The single authorization check for documents. Every read or write of a document or its
 * sharing settings goes through here.
 *
 * - No access at all: 404, so strangers can't find out which documents exist.
 * - Some access, but not enough: 403.
 */
export async function getDocumentForUser(userId: string, documentId: string, required: Access) {
  if (!z.uuid().safeParse(documentId).success) throw documentNotFound();

  const document = await db.document.findUnique({
    where: { id: documentId },
    include: { owner: personFields, shares: { where: { userId } } },
  });
  if (!document) throw documentNotFound();

  const isOwner = document.ownerId === userId;
  const isShared = document.shares.length > 0;
  if (!isOwner && !isShared) throw documentNotFound();
  if (required === "owner" && !isOwner) {
    throw forbidden("Only the document's owner can do this.");
  }
  return { ...document, isOwner };
}

type AuthorizedDocument = Awaited<ReturnType<typeof getDocumentForUser>>;

export function toDocumentDetail(document: AuthorizedDocument): DocumentDetail {
  return {
    id: document.id,
    title: document.title,
    content: document.content as JSONContent,
    version: document.version,
    updatedAt: document.updatedAt.toISOString(),
    owner: document.owner,
    isOwner: document.isOwner,
  };
}

export async function listDocuments(userId: string): Promise<DocumentLists> {
  const [owned, shared] = await Promise.all([
    db.document.findMany({
      where: { ownerId: userId },
      select: summaryFields,
      orderBy: { updatedAt: "desc" },
    }),
    db.document.findMany({
      where: { shares: { some: { userId } } },
      select: summaryFields,
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const toSummary = ({ _count, updatedAt, ...rest }: (typeof owned)[number]) => ({
    ...rest,
    updatedAt: updatedAt.toISOString(),
    shareCount: _count.shares,
  });
  return { owned: owned.map(toSummary), shared: shared.map(toSummary) };
}

export async function createDocument(ownerId: string, title: string, input: unknown) {
  const { content, excerpt } = parseContent(input);
  return db.document.create({
    data: { ownerId, title, content, excerpt },
    select: { id: true, title: true },
  });
}

export async function renameDocument(documentId: string, title: string) {
  return db.document.update({
    where: { id: documentId },
    data: { title },
    select: { title: true, version: true, updatedAt: true },
  });
}

/**
 * Saves content only if nobody else has saved since the caller loaded `baseVersion`, so two
 * people editing at once get a conflict to resolve, not a silent overwrite.
 */
export async function saveContent(documentId: string, input: unknown, baseVersion: number) {
  const { content, excerpt } = parseContent(input);

  const { count } = await db.document.updateMany({
    where: { id: documentId, version: baseVersion },
    data: { content, excerpt, version: { increment: 1 } },
  });
  const current = await db.document.findUnique({
    where: { id: documentId },
    select: { title: true, version: true, updatedAt: true },
  });
  if (!current) throw documentNotFound();
  if (count === 0) {
    throw new ApiError(409, "version_conflict", "Someone else has edited this document.", {
      currentVersion: current.version,
    });
  }
  return { ...current, version: baseVersion + 1 };
}

export async function listShares(document: AuthorizedDocument): Promise<ShareList> {
  const shares = await db.documentShare.findMany({
    where: { documentId: document.id },
    select: { user: personFields },
    orderBy: { createdAt: "asc" },
  });
  return { owner: document.owner, people: shares.map((share) => share.user) };
}

export async function shareDocument(document: AuthorizedDocument, email: string) {
  const person = await db.user.findUnique({ where: { email }, ...personFields });
  if (!person) {
    throw new ApiError(404, "user_not_found", `Nobody here uses ${email}. Check the address.`);
  }
  if (person.id === document.ownerId) {
    throw new ApiError(400, "already_owner", "You already own this document.");
  }
  // Sharing twice with the same person is harmless.
  await db.documentShare.upsert({
    where: { documentId_userId: { documentId: document.id, userId: person.id } },
    create: { documentId: document.id, userId: person.id },
    update: {},
  });
  return person;
}

export async function unshareDocument(documentId: string, userId: string) {
  if (!z.uuid().safeParse(userId).success) return;
  await db.documentShare.deleteMany({ where: { documentId, userId } });
}
