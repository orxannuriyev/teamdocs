# Plan

Timebox: about 4 hours, started 01:55 (local time, Dec 18, 2026). Order: a working, deployed core first, then one stretch feature.

## Architecture

One Next.js 16 app (App Router) on Vercel. Pages are server components that load data directly. Mutations go through JSON route handlers under `/api`, called from client components. Postgres on Supabase, accessed only from the server with Prisma 7 (`@prisma/adapter-pg`).

```
browser ── Tiptap editor, autosave ──► /api/documents/[id]/content (PUT, optimistic version check)
        ── dashboard, dialogs      ──► /api/documents, /api/documents/[id], /shares, /import
server  ── userRoute() wrapper: session → handler → errors as JSON
        ── getDocumentForUser(userId, docId, "read" | "write" | "owner")   ← every document access
        ── parseContent(): validates JSON against the editor's ProseMirror schema
db      ── User, Document (Tiptap JSON + excerpt + version), DocumentShare
```

## Data model

- `User` (id, email unique, name, passwordHash)
- `Document` (id, title, content jsonb, excerpt, version, ownerId, timestamps)
- `DocumentShare` (documentId, userId) with a composite primary key

## Routes

| Method | Path | Access |
| --- | --- | --- |
| POST | /api/auth/login, /api/auth/logout | public |
| GET, POST | /api/documents | signed in (list own + shared, create) |
| POST | /api/documents/import | signed in |
| GET, PATCH, DELETE | /api/documents/[id] | read, write (rename), owner |
| PUT | /api/documents/[id]/content | write |
| GET, POST | /api/documents/[id]/shares | read, owner |
| DELETE | /api/documents/[id]/shares/[userId] | owner |
| GET | /api/users | signed in (share picker) |

No access: 404. Some access but not enough: 403. Signed out: 401.

## Milestones

1. Scaffold, schema, migration, seed
2. Auth, document CRUD, editor with autosave
3. Sharing and authorization, file import
4. Tests (route handlers against PGlite), lint, types, build
5. Deploy to Vercel at about the 2-hour mark, verify on the live URL
6. Stretch (one): viewer/editor roles
7. Docs, screenshots, zip

## Scope cuts (decided up front)

- No real-time co-editing or presence. Concurrent edits are caught with a version check instead.
- No sign-up, password reset or rate limiting: seeded demo accounts only.
- Import creates a new document; images and tables are not carried over (text from tables is).
