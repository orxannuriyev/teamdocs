import type { JSONContent } from "@tiptap/core";

/** Shapes returned by the API and passed from server pages to client components. */

export type Person = { id: string; name: string; email: string };

export type DocumentSummary = {
  id: string;
  title: string;
  excerpt: string;
  updatedAt: string;
  owner: Person;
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
  isOwner: boolean;
};

export type ShareList = { owner: Person; people: Person[] };

export type ImportResult = { document: { id: string; title: string }; notes: string[] };
