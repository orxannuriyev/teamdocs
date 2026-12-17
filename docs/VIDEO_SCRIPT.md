# Video walkthrough (3–5 minutes)

Have open: the live app (https://teamdocs-gules.vercel.app), `samples/` in Finder, the repo in an editor.

## 1. What it is (20 s)

"Teamdocs is a small document editor for internal teams: write rich text in the browser, import Word, Markdown and text files, and share documents with teammates as editors or viewers. It's deployed on Vercel with Postgres on Supabase."

Show the login page: the demo accounts are listed, one click signs in.

## 2. Main flow as Alice (90 s)

1. Sign in as **Alice**. Point out the name in the header, the **My documents** / **Shared with me** split, and the Owner/Shared badges and owner colours on the cards.
2. **New document.** Rename it in the title field. Type a heading (Text style → Heading 1), a paragraph with **bold**, *italic* and underline, then a bulleted and a numbered list. Point at the toolbar's active states and the "Saving… / Saved" status.
3. **Reload** the page: everything is still there.
4. Back to documents → **Import file** → `samples/vendor-review.docx`. Point out the message that tables were flattened, open it: headings, underline and nested lists survived. Mention that .pdf or files over 2 MB are refused with a reason.
5. Open the new document → **Share** → add `ben@teamdocs.example` as **Can edit**, and Chloe as **Can view**.

## 3. Switch users (60 s)

1. Sign out, sign in as **Ben**. The document is under **Shared with me**, "from Alice, can edit". Open it, add a line, reload.
2. Sign in as **Chloe**. Open the same document: read-only, no toolbar, a banner explains why.
3. Paste the URL of Alice's private *Interview notes* document: **Document not found**, served as a real HTTP 404.

## 4. Under the hood (60 s)

Open in the editor:

- `src/server/documents.ts` → `getDocumentForUser(userId, documentId, "read" | "write" | "owner")`: the one place access is decided; 404 for no access, 403 for not enough.
- `src/server/content.ts` → content validated against the editor's own ProseMirror schema on every write.
- `saveContent` → `WHERE version = baseVersion`: concurrent saves can't overwrite each other; the editor offers "keep mine / load theirs".
- `tests/access.test.ts` → the access matrix; run `npm test` (75 tests, no database setup: real route handlers against in-process Postgres).

## 5. Cuts and decisions (30 s)

- Cut: real-time co-editing (needs Yjs plus a websocket service), images and tables, sign-up and password reset.
- Stretch chosen: viewer/editor roles, because it strengthens the access model, the part of the brief that matters most.
- Decisions with alternatives are in `docs/DECISIONS.md`.

## 6. AI usage (30 s)

- Built with Claude Code working autonomously; I supplied the constraints and the account steps.
- Mention one thing it got right (reading bundled Next.js docs → avoided 200-instead-of-404) and one it got wrong and caught (the click-counts-as-edit bug, found in a live check).
- Everything was verified by tests that were themselves checked by breaking the code, and by walking the flow on the live URL.
