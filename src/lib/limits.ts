/** Limits and file types shared by the UI and the server, so what we say is what we enforce. */

export const MAX_TITLE_LENGTH = 200;

/** Kept well below Vercel's 4.5 MB request limit so that our own error message is the one shown. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** Largest document we store, measured as serialized JSON. Must also fit in one save request. */
export const MAX_CONTENT_BYTES = 3 * 1024 * 1024;

export const IMPORT_EXTENSIONS = [".docx", ".md", ".txt"] as const;

export const SUPPORTED_FILES = "Word (.docx), Markdown (.md) and plain text (.txt)";

export const IMPORT_HINT = `${SUPPORTED_FILES} files, up to 2 MB`;

export const UNTITLED = "Untitled document";
