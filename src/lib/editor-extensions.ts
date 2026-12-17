import type { Extensions } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";

export const HEADING_LEVELS = [1, 2, 3] as const;

/**
 * The document format. The browser editor, server-side validation and file import all use this
 * one list, so anything the server accepts is something the editor can open.
 */
export const documentExtensions: Extensions = [
  StarterKit.configure({
    heading: { levels: [...HEADING_LEVELS] },
    link: { openOnClick: false, defaultProtocol: "https" },
    // It appends an empty paragraph on the first click into a document that ends in a list,
    // which counts as an edit: opening a document would save it and could cause false conflicts.
    trailingNode: false,
  }),
];
