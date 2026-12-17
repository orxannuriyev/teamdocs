# Decisions

Every meaningful choice made on my own during the build, with the alternatives and why.

## Platform and stack

**Supabase project in `us-east-1`, created with the Supabase MCP connector.** Vercel functions run in `iad1` (Washington, D.C.) by default, and every request makes one or two database round trips, so putting the database next to them matters more than putting it near me. The free plan allows two active projects and one slot was free; the quoted cost was $0.

**Cache Components turned off.** `create-next-app` 16.5 turns on `cacheComponents` and `partialPrefetching`. With them, a page streams a static shell first, so a `notFound()` for a document you can't access goes out with HTTP 200 instead of 404. Every page here is per-user and dynamic, so the feature buys nothing and costs correct status codes.

**Prisma 7.10.1, not the `latest` tag.** `npm view prisma version` returns `8.0.0-rc.45`, a release candidate, while `@prisma/client` latest is 7.10.1. I pinned both to 7.10.1. Prisma 7 needs a driver adapter; I used `@prisma/adapter-pg`.

**npm `overrides` for `effect`.** `npm audit` flagged 3 high-severity findings, all one ReDoS in `effect` 3.20, pulled in by the Prisma CLI's config loader. Overriding it to `^3.22.6` (same major) cleared the audit, and the CLI still works.

**Session pooler (port 5432) for `DIRECT_URL`, instead of the direct host.** The brief asks for the direct connection on 5432 for migrations. On Supabase's free plan the direct host (`db.<ref>.supabase.co`) is IPv6-only, which many home networks and CI runners can't reach. The session pooler is also on port 5432, supports the prepared statements and advisory locks migrations need, and works over IPv4. `DATABASE_URL` is the transaction pooler on 6543, as asked.

**`sslmode=require&uselibpqcompat=true` in connection strings.** Without `sslmode`, node-postgres connects to Supabase unencrypted. Plain `sslmode=require` in recent `pg` means "verify the certificate against the system CAs", which fails because Supabase uses its own CA. `uselibpqcompat=true` gives libpq's meaning: encrypted, certificate not verified. Shipping Supabase's CA certificate would be stricter; noted as a follow-up.

**Row level security on, with no policies.** Supabase serves the `public` schema through its REST API. The app never uses that API; Prisma connects as the table owner, which bypasses RLS. Enabling RLS in the migration means the REST API roles can't read or change anything even if the anon key leaks.

## Application design

**Signed session cookie (JWT via `jose`), not database sessions or an auth library.** The brief asks for email and password with hashed passwords and seeded users. An httpOnly, SameSite=Lax cookie holding a signed user id is the least code that is still correct. The user is looked up on every request, so a deleted user is signed out at once. Trade-off: a session can't be revoked before it expires (7 days) except by rotating `SESSION_SECRET`. NextAuth/Auth.js would add configuration without adding anything this scope needs.

**bcrypt (`bcryptjs`, cost 10).** Pure JavaScript, so no native build on Vercel. A login with an unknown email still runs a bcrypt comparison, so response time doesn't reveal which emails exist.

**Authorization in one function: `getDocumentForUser(userId, documentId, required)`.** `required` is `read`, `write` or `owner`. Every route that touches a document, its content or its shares calls it first; pages call it too. No access at all returns 404 (the same body as a document that doesn't exist, and as a malformed id), so ids can't be probed. Access that isn't enough (a collaborator trying to delete or share) returns 403, because they already know the document exists.

**Only the owner can share, unshare or delete.** Editors can also rename, since renaming is part of editing in most document tools.

**Content is validated against the editor's own schema on the server.** The browser editor, the server and the importer build their ProseMirror schema from one extension list (`src/lib/editor-extensions.ts`). On every save the server runs `Node.fromJSON(schema, json).check()` and stores the normalized result, so the database can only ever hold documents the editor can open. A zod schema for recursive Tiptap JSON would be weaker and duplicate the schema. The same step rejects NUL characters and unpaired surrogates, which Postgres `jsonb` refuses with a 500 otherwise.

**Optimistic concurrency with a `version` column.** Shared documents can be open in two browsers. A save sends the version it was based on; the update is `WHERE id = $1 AND version = $2`, so of two simultaneous saves exactly one wins and the other gets 409 with the current version. The editor then asks the user to load the latest version or keep theirs. Last-write-wins would silently lose someone's work. Real-time co-editing (Yjs) was out of scope for 4 hours.

**Rename and content save are separate endpoints** (`PATCH /documents/[id]` and `PUT /documents/[id]/content`). A first version had one PATCH that accepted either; zod's union then reported "send a title or content" instead of the real problem ("Give the document a title"). Separate endpoints keep validation messages precise, and renaming doesn't need a version.

**`excerpt` column.** The dashboard shows the first lines of each document. Storing a short plain-text excerpt on save means listing documents never loads full content. Headings and list items are marked in it (`# `, `• `), so a card can show a miniature of the page rather than a run of text. When that format changed, `scripts/refresh-excerpts.mts` recomputed the stored excerpts without touching `updatedAt`.

**Import converts everything to HTML, then to editor JSON with Tiptap's own parser.** Markdown goes through `marked`, Word through `mammoth`, then `generateJSON` from `@tiptap/html/server` (happy-dom, with scripts, iframes and resource loading off) parses it with the editor schema. One code path for both formats, and anything the editor can't represent (scripts, iframes, `javascript:` links) is dropped by the schema rather than by a hand-written sanitizer. Plain text is turned into paragraphs directly.

**Import details.** Mammoth ignores underline by default, so the style map adds `u => u`. Heading levels 4–6 become level 3 (the editor has three). Images are dropped and tables become one paragraph per cell; the user is told about both after importing. Markdown task lists keep their state as ☑/☐ text. UTF-16 text files (Windows Notepad) are decoded; other non-UTF-8 or binary files are rejected with a message.

**Limits: 2 MB per upload, 3 MB of stored content.** Vercel rejects request bodies over 4.5 MB with its own error page, so our limits sit below that and give a clear message instead. The content limit also has to fit in a single save request.

## Stretch feature: viewer and editor roles

**Chosen over Markdown/PDF export, version history and presence.** The access model is the part of the brief that's checked hardest ("enforced on the server for every read and write"), so the stretch went into deepening it. Because every route already goes through `getDocumentForUser`, roles were one enum column, one extra check (`write` + viewer → 403) and UI changes. The access-matrix tests grew a viewer column, so every operation is tested for every role. Export would have been the next choice (small and self-contained); version history and presence each needed more than the remaining time could cover well.

**Details.** `DocumentShare.role` is `VIEWER | EDITOR` with default `EDITOR`, so shares created before the migration kept the edit access they had. The migration is additive, so it was applied to production before deploying the code that uses it, with no downtime. Sharing with someone who already has access changes their role (an upsert), so one endpoint covers "add person" and "change role". Viewers get a read-only editor with no toolbar, a read-only title and a banner saying who to ask for edit access. The server still refuses their writes, which a test checks.

**The demo seed resets sharing on every run** (Ben's *Weekly ops review* is shared with Alice as editor and Chloe as viewer), but never touches document content. That keeps the README's account table true even after reviewers have changed sharing.

## Visual design

**A quiet, paper-like interface with one idea carried throughout: documents look like pages.** Dashboard cards show a miniature of the page, the editor puts the text on a white sheet, the login page shows a stack of sheets and the 404 page shows a locked one. Grey "desk" background, near-black ink, no accent colour beyond what the content needs.

**People have colours, documents don't.** Each person gets a colour from a hash of their email (six colours that pass contrast with white text). It appears on their avatar and as the top edge of documents they own, so "whose is this?" can be answered at a glance in "Shared with me".

**Two typefaces with separate jobs.** Hanken Grotesk for the interface, Literata (a serif designed for long reading on screens) for document text, so the writing reads differently from the controls around it.

**Mobile is supported, not just tolerated.** The editor bar collapses to one row, the toolbar scrolls sideways instead of wrapping into three rows, and the signed-in user's name stays visible.

## Deployment

**Vercel's Git integration instead of the CLI.** Linking the GitHub repo means every push to `main` deploys, with no local Vercel login. Migrations are applied from a developer machine (`npm run db:migrate`) rather than in the Vercel build, so a failed build can't leave the database half-migrated, and migrations are reviewed before they run against production.

**Environment variables were added through the Vercel dashboard as Secret variables, not through the Vercel API.** The Vercel connector only accepts values inline, which would have put the database password into the AI session. I wrote a paste-ready file (gitignored, never opened) and copied it to the clipboard instead. Secret variables can't target the Development environment, which doesn't matter here: local development uses `.env`.

**Production URL `teamdocs-gules.vercel.app`.** Vercel assigned it because `teamdocs.vercel.app` is taken. The project keeps Vercel's default Standard Protection: preview and per-deployment URLs require a Vercel login, while the production domain is public.

## Testing

**Route handlers are tested against a real Postgres running in-process (PGlite).** Tests call the exported `GET`/`POST`/… functions with real `Request` objects. The database is PGlite built from the same migration SQL as production, via `pglite-prisma-adapter`. Only two things are replaced: the database client and Next's cookie store. This tests the real authorization path, SQL and status codes, needs no database setup, and runs in a few seconds with `npm test`. Mocking Prisma would test nothing that matters here; a Supabase test database would make `npm test` depend on credentials and the network.

**Word fixtures are generated in the test with the `docx` package** instead of checked-in binary files, so the input is readable next to the assertion.
