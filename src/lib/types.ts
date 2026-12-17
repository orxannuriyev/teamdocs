import type { JSONContent } from "@tiptap/core";

/** Shapes returned by the API and passed from server pages to client components. */

export type Person = { id: string; name: string; email: string };

/** What a person may do with a document. Only the owner can share, unshare or delete. */
export type Role = "owner" | "editor" | "viewer";

export type ShareRoleName = Exclude<Role, "owner">;

export type DocumentSummary = {
  id: string;
  title: string;
  excerpt: string;
  updatedAt: string;
  owner: Person;
  /** The signed-in user's role on this document. */
  role: Role;
  /** How many people other than the owner have access. */
  shareCount: number;
};

export type DocumentLists = { owned: DocumentSummary[]; shared: DocumentSummary[] };

export type DocumentDetail = {
  id: string;
  title: string;
  content: JSONContent;
  version: number;
  updatedAt: string;
  owner: Person;
  role: Role;
};

export type ShareList = { owner: Person; people: (Person & { role: ShareRoleName })[] };

export type ImportResult = { document: { id: string; title: string }; notes: string[] };
