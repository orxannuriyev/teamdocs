# AI log

Running notes, written as I went. Tooling: Claude Code (Claude Opus 5.5) working autonomously in a terminal, with the Supabase and Vercel MCP connectors.

## Where AI sped things up

- Provisioning: listed Supabase organizations and projects, checked the cost ($0), and created the project through the Supabase connector without leaving the terminal.
- Version checks before writing code: `npm view` showed that `prisma@latest` is an 8.0 release candidate while `@prisma/client` is 7.10.1, so both were pinned to 7.10.1 before anything was generated.
- Read the docs bundled with Next.js 16.5 (`node_modules/next/dist/docs`) instead of relying on memory, which surfaced the Cache Components default and its effect on 404 status codes.
- Read `@tiptap/html/server` source to confirm that HTML parsing runs with JavaScript, iframes and resource loading disabled before using it on uploaded files.

## Bugs introduced and how they were caught

- One PATCH endpoint for both rename and content save: zod's union replaced the specific validation message with a generic one. Caught while reading the schema before running it; split into two endpoints.
- Dialogs reset their state with `setState` inside `useEffect` when opened. The React Compiler lint rules (`react-hooks/set-state-in-effect`) flagged it. Fixed by mounting each dialog only while open, so it starts with fresh state and needs no reset.
- The first autosave hook called itself recursively from inside its own `useCallback` (to save edits that arrived during a save, and to retry). Lint flagged reading the callback before it was declared. Rewrote it as a loop that drains pending content, with retries driven by an effect on the error state. The loop is also easier to reason about: one save in flight, newest content always wins.
- The import error message read "Choose a Word (.docx), Markdown (.md) or text (.txt), up to 2 MB file." Caught by reading real HTTP responses with curl; split into a list of file types and a separate size hint.
- After an import that had notes (e.g. "tables were flattened"), the dashboard behind the dialog still showed the old list until the dialog closed. Seen in the browser; now refreshes when the dialog opens.
- Choosing the Supabase pooler host: the brief's `aws-0-<region>` pattern (and `aws-1`) answered "tenant not found" for the new project. Found the right cluster (`aws-2-us-east-1`) by probing with a wrong password: the right host says "password authentication failed", the wrong ones say "tenant not found". No secrets needed for the check.

- After the roles migration, the local dev server failed with `Unknown field 'role'`: the Prisma client is cached on `globalThis` across hot reloads, so the running server kept the old generated client. Seen in the browser while testing as Chloe; fixed by restarting the dev server. Production was unaffected because Vercel generates the client on every build. Worth knowing when demoing schema changes.
- First version of the viewer card replaced the "Shared" badge with "View only". The brief asks for an owner/shared badge, so the badge came back and the role moved into the "from Ben, view only" text.

- **Clicking into a document counted as an edit.** Found on the live site while taking screenshots: one click showed "Unsaved changes" and sent a save. Tiptap 3's StarterKit includes a trailing-node extension that appends an empty paragraph to a document ending in a list on the first interaction. In a shared document that bumps the version and can give a collaborator a false conflict. The same request log showed two 403 saves from the viewer's read-only editor, because the plugin changes the document even when editing is off. Fixed by turning the extension off and never scheduling saves from a read-only editor; verified on production (click → still "Saved", no request). Lesson: an "autosave works" test should also check that nothing is saved when nothing was typed.

## Approaches tried and abandoned

- Linking Vercel to the GitHub repo from the terminal: Vercel's GitHub app only has access to selected repositories, so the new repo was invisible to it (`repo_not_found`). Needs a one-time click in GitHub settings.
- Passing the database URL to Vercel through the Vercel connector: Claude Code's safety classifier blocked reading the secret into the session. Wrote a gitignored file without opening it and copied it to the clipboard for a dashboard paste instead. Slower by one manual step, but the password never entered the AI transcript.
- Using the Supabase direct host (`db.<ref>.supabase.co`) for migrations: it has only an IPv6 address, which this network can't reach. Switched to the session pooler on port 5432.

## How correctness was verified

- Walked every flow in the browser (Claude's built-in browser pane) against a scratch local Postgres while waiting for database credentials: demo sign-in, dashboard, editing with toolbar formatting, autosave, reload persistence, Word import with the notes dialog, sharing from the dialog.
- Conflict handling, end to end: opened a shared document as Alice in the browser, saved a competing edit as Ben with curl, typed as Alice. The banner appeared; "Load their version" replaced the content, and in a second round "Keep my version" saved Alice's text as version 4.
- HTTP-level checks with curl as Chloe: a page she can't access returns a real 404 (not 200 with a not-found UI), deleting Ben's shared document returns 403, malformed JSON 400, a .pdf 415, a 2.1 MB file 413.
- `npm run build` (production build), `tsc --noEmit` and `eslint` all clean.

- `npm test`: 64 tests calling real route handlers against PGlite.
- The tests were checked for teeth by breaking the code on purpose, one change at a time, and confirming each break fails at least one test:
  - removing the "no access → 404" check: 4 failures
  - giving shared users owner rights: 3 failures
  - removing the version check from saves: 2 failures
  - removing the underline style mapping from Word import: 1 failure
  - removing the sign-in check from `userRoute`: 4+ failures
