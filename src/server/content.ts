import { getSchema, type JSONContent } from "@tiptap/core";
import { Node } from "@tiptap/pm/model";
import { documentExtensions } from "@/lib/editor-extensions";
import { MAX_CONTENT_BYTES } from "@/lib/limits";
import { ApiError } from "./errors";

const schema = getSchema(documentExtensions);
const EXCERPT_LENGTH = 320;

/**
 * The opening lines of a document as plain text, one line per block. Headings start with "# "
 * and list items with "• ", so the dashboard can draw a miniature of the page.
 */
export function buildExcerpt(doc: Node) {
  const lines: string[] = [];
  let length = 0;
  doc.descendants((node, _pos, parent) => {
    if (length >= EXCERPT_LENGTH) return false;
    if (!node.isTextblock) return true;
    const text = node.textContent.replace(/\s+/g, " ").trim();
    if (text) {
      const prefix = node.type.name === "heading" ? "# " : parent?.type.name === "listItem" ? "• " : "";
      lines.push(prefix + text);
      length += text.length;
    }
    return false;
  });
  return lines.join("\n").slice(0, EXCERPT_LENGTH).toWellFormed();
}

export const EMPTY_CONTENT: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

/** Postgres can't store NUL characters or unpaired surrogates in text or jsonb. */
export function isStorableText(text: string) {
  return !text.includes("\0") && text.isWellFormed();
}

function hasOnlyStorableText(value: unknown): boolean {
  if (typeof value === "string") return isStorableText(value);
  if (typeof value !== "object" || value === null) return true;
  return Object.values(value).every(hasOnlyStorableText);
}

/**
 * Checks untrusted JSON against the editor's schema and returns it in normalized form, with a
 * plain-text excerpt. Unknown nodes, marks and nesting are rejected, not silently stored.
 */
export function parseContent(input: unknown): { content: JSONContent; excerpt: string } {
  if (Buffer.byteLength(JSON.stringify(input) ?? "") > MAX_CONTENT_BYTES) {
    throw new ApiError(
      413,
      "content_too_large",
      "This document is too long to save. Split it into smaller documents.",
    );
  }

  try {
    const doc = Node.fromJSON(schema, input);
    doc.check();
    if (doc.type !== schema.topNodeType) throw new Error("The root node must be a document.");

    const content = doc.toJSON() as JSONContent;
    if (!hasOnlyStorableText(content)) throw new Error("Unsupported characters.");

    return { content, excerpt: buildExcerpt(doc) };
  } catch {
    throw new ApiError(400, "invalid_content", "The document content isn't in a supported format.");
  }
}
