import { generateJSON } from "@tiptap/html/server";
import type { JSONContent } from "@tiptap/core";
import mammoth from "mammoth";
import { Marked } from "marked";
import { documentExtensions } from "@/lib/editor-extensions";
import { IMPORT_EXTENSIONS, MAX_TITLE_LENGTH, MAX_UPLOAD_BYTES, SUPPORTED_FILES, UNTITLED } from "@/lib/limits";
import { ApiError } from "./errors";

type ImportExtension = (typeof IMPORT_EXTENSIONS)[number];

export type ImportedDocument = {
  title: string;
  content: JSONContent;
  /** What couldn't be carried over, phrased for the person importing. */
  notes: string[];
};

/** Converts an uploaded file into editor content. Throws an ApiError if it can't be imported. */
export async function importFile(file: File): Promise<ImportedDocument> {
  const extension = checkFile(file);
  const bytes = Buffer.from(await file.arrayBuffer());
  const title = titleFromFilename(file.name, extension);

  if (extension === ".txt") {
    return { title, content: textToContent(decodeText(bytes)), notes: [] };
  }
  const html =
    extension === ".docx" ? await docxToHtml(bytes) : await markdownToHtml(decodeText(bytes));
  return { title, content: htmlToContent(html), notes: describeLosses(html) };
}

function checkFile(file: File): ImportExtension {
  const extension = IMPORT_EXTENSIONS.find((candidate) =>
    file.name.toLowerCase().endsWith(candidate),
  );
  if (!extension) {
    throw new ApiError(
      415,
      "unsupported_file_type",
      `${file.name} can't be imported. You can import ${SUPPORTED_FILES} files.`,
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(
      413,
      "file_too_large",
      `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 2 MB.`,
    );
  }
  if (file.size === 0) {
    throw new ApiError(422, "empty_file", `${file.name} is empty.`);
  }
  return extension;
}

function titleFromFilename(filename: string, extension: string) {
  const name = filename.slice(0, -extension.length).replaceAll("\0", "").trim();
  return name.slice(0, MAX_TITLE_LENGTH).toWellFormed() || UNTITLED;
}

function decodeText(bytes: Buffer): string {
  const isUtf16 = bytes[0] === 0xff && bytes[1] === 0xfe; // Byte order mark, e.g. from Notepad.
  try {
    const text = new TextDecoder(isUtf16 ? "utf-16le" : "utf-8", { fatal: true }).decode(bytes);
    if (!text.includes("\0")) return text;
  } catch {
    // Falls through to the same error as binary content.
  }
  throw new ApiError(
    422,
    "unreadable_file",
    "This file isn't plain text. Save it with UTF-8 encoding and try again.",
  );
}

/** Blank lines separate paragraphs; single line breaks are kept as line breaks. */
function textToContent(text: string): JSONContent {
  const paragraphs = text
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n+/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim() !== "");

  return {
    type: "doc",
    content: paragraphs.length === 0 ? [{ type: "paragraph" }] : paragraphs.map(toParagraph),
  };
}

function toParagraph(block: string): JSONContent {
  const content = block.split("\n").flatMap((line, index): JSONContent[] => [
    ...(index > 0 ? [{ type: "hardBreak" }] : []),
    ...(line ? [{ type: "text", text: line }] : []),
  ]);
  return { type: "paragraph", content };
}

const markdown = new Marked({
  gfm: true,
  renderer: {
    // The editor has no checkboxes or tables, so keep their meaning as text.
    checkbox: ({ checked }) => (checked ? "☑ " : "☐ "),
    tablecell(token) {
      return `<td><p>${this.parser.parseInline(token.tokens)}</p></td>`;
    },
  },
});

async function markdownToHtml(text: string) {
  return markdown.parse(text);
}

async function docxToHtml(bytes: Buffer) {
  try {
    const { value } = await mammoth.convertToHtml(
      { buffer: bytes },
      {
        // Mammoth ignores underline by default because it can be mistaken for a link.
        styleMap: ["u => u", "p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"],
        // Images are dropped later, so don't inline their data into the HTML.
        convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
      },
    );
    return value;
  } catch {
    throw new ApiError(
      422,
      "unreadable_file",
      "This Word file couldn't be read. It may be damaged or password-protected.",
    );
  }
}

function htmlToContent(html: string): JSONContent {
  // The editor has three heading levels; without this, deeper ones would become plain text.
  const normalized = html.replace(/<(\/?)h[4-6]\b/gi, "<$1h3");
  return generateJSON(normalized, documentExtensions);
}

function describeLosses(html: string) {
  const notes: string[] = [];
  if (/<img\b/i.test(html)) notes.push("Images were left out. Only text is imported.");
  if (/<table\b/i.test(html)) notes.push("Tables were turned into plain paragraphs, one per cell.");
  return notes;
}
