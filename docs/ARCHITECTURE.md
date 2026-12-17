# Architecture

## Stack, and why

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router), TypeScript, React 19 | Pages and API in one deployable unit; server components load data without a client fetch layer. |
| Editor | Tiptap 3 (ProseMirror), content stored as Tiptap JSON | Structured content that can be validated against a schema; good keyboard and paste behaviour out of the box. |
| Database | Postgres on Supabase (free plan), via Prisma 7 + `@prisma/adapter-pg` | Relational fits users/documents/shares; `jsonb` holds the document. Supabase gives a free hosted Postgres with a pooler for serverless. |
| Validation | zod 4 for request bodies; the ProseMirror schema for document content | zod for shapes, the editor's own schema for what a document may contain. |
| Import | `mammoth` (.docx → HTML), `marked` (.md → HTML), `@tiptap/html` (HTML → editor JSON) | One conversion path; the editor schema decides what survives. |
| Auth | Signed httpOnly cookie (`jose`, HS256) + bcrypt (`bcryptjs`) | Smallest correct solution for seeded email/password users. |
| Styling | Tailwind CSS 4 | Fast to build a consistent, minimal UI. |
| Tests | Vitest 5 + PGlite (Postgres compiled to WebAssembly, in-process) | Route handlers run against real Postgres with the production migrations and need no setup. |
| Hosting | Vercel (functions in `iad1`), Supabase in `us-east-1` | Free; database and functions in the same region. |

## Request flow

```
Browser
 ├─ Server-rendered pages: /login, /documents, /documents/[id]
 │     page → requirePageUser() → getDocumentForUser() → render (or notFound() → HTTP 404)
 └─ JSON API, called from client components
       userRoute() ─ session cookie → user (or 401)
                   ─ handler: zod-validated body → getDocumentForUser(user, id, need) → Prisma
                   ─ errors → { error: { code, message } } with the right status
```

All database access happens on the server. The browser never talks to Supabase directly, and Supabase's REST API can't read the tables (RLS on, no policies).

## Data model

```
User            id (uuid), email (unique), name, passwordHash, createdAt
Document        id (uuid), title, content (jsonb), excerpt, version, ownerId → User, createdAt, updatedAt
DocumentShare   (documentId → Document, userId → User) primary key, role (VIEWER | EDITOR), createdAt
```

- `content` is Tiptap JSON, validated and normalized against the editor schema on every write.
- `excerpt` is the opening ~320 characters, one line per block, with headings marked `# ` and list items `• `. It is written on save, so the dashboard can draw a miniature page without loading full documents.
- `version` increases by one on every content save and is the basis for conflict detection.
- Deleting a user or document cascades to its shares.

## Authorization model

One function decides access: `getDocumentForUser(userId, documentId, required)` in `src/server/documents.ts`.

| Caller's relationship | `read` (open, see who has access) | `write` (edit, rename) | `owner` (share, change roles, unshare, delete) |
| --- | --- | --- | --- |
| Owner | ✓ | ✓ | ✓ |
| Shared as editor | ✓ | ✓ | 403 |
| Shared as viewer | ✓ | 403 | 403 |
| Anyone else | 404 | 404 | 404 |
| Signed out | 401 | 401 | 401 |

- 404 for "no access" is deliberate: it's indistinguishable from a document that doesn't exist (and from a malformed id), so ids can't be probed.
- Every route that touches a document calls this function before doing anything else, and the document page calls it too. The test suite runs every operation as owner, editor, viewer, stranger and signed-out user, and checks that refused requests change nothing.
- The UI mirrors these rules (viewers get a read-only editor, non-owners don't see Delete), but only for clarity: the server never relies on it.

## Saving and conflicts

The editor autosaves 800 ms after typing stops. Only one save runs at a time; edits made during a save are sent straight after. Each save sends the `version` it was based on, and the server updates `WHERE id = ? AND version = ?`. If someone else saved first, the server answers 409 and the editor shows a banner: keep my version (save over theirs) or load theirs. Network and server errors retry every 4 seconds; the status in the header always says which state you're in. Closing the tab with unsaved changes asks for confirmation.

## What was prioritized

1. Correct, server-enforced access rules with tests that prove them.
2. Content integrity: the database only ever holds documents the editor can open, and concurrent edits can't silently overwrite each other.
3. A reviewer can try everything in minutes: demo accounts on the login page, sample import files in `samples/`, clear messages for every failure.

## What was cut, and why

| Cut | Why |
| --- | --- |
| Real-time co-editing and presence | Needs a CRDT (Yjs) and a websocket service; not credible in 4 hours alongside everything else. The version check covers the data-loss risk. |
| Sign-up, password reset, rate limiting on login | The brief allows seeded users; these are standard but don't demonstrate anything new here. |
| Images and tables in documents | Would need storage for images and table editing UI. Import keeps table text and tells the user what was dropped. |
| Links from the toolbar | Links survive import and paste and are sanitized, but there's no button to add one. |
| Version history, export, presence | One stretch feature was allowed; viewer/editor roles was chosen because it strengthens the access model (see DECISIONS.md). |

## With 2–4 more hours

1. Real-time collaboration with Yjs (Tiptap's collaboration extension) over a small websocket service, plus presence avatars. The version column becomes a fallback.
2. Version history: store a snapshot every N saves; show and restore from a side panel.
3. Login rate limiting and an audit trail for sharing changes.
4. End-to-end browser tests (Playwright) for the editor and import flows; today those are verified by hand and by API-level tests.
5. Verify Supabase's TLS certificate against its CA (currently encrypted but unverified).
