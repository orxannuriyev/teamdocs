# AI workflow

## How the work was split

I designed the architecture and directed the work; Claude Code wrote the code.

- **I designed the architecture:** the stack (Next.js App Router, Tiptap, Prisma on Supabase Postgres, Zod validation on every route, Vitest, Vercel), the access model (an owner who shares by email or from a user list, separate "My documents" and "Shared with me", access enforced on the server with 403/404), the import pipeline (mammoth for Word, a Markdown parser, plain text), and the scope and deliverables.
- **I set the rules the agent worked under:** record every decision with its reason in [DECISIONS.md](DECISIONS.md), never commit a secret, never call something done without running it, and test access control and import specifically.
- **I owned the accounts and the secrets:** signed in to Supabase, Vercel and GitHub, gave Vercel access to the repository, and pasted the connection strings into Vercel myself, so the database password never went through the AI transcript.
- **I reviewed the result on the live site** and sent it back for a second design pass (page-like previews, mobile editor, login page).

The agent's part is below: what it sped up, what was changed or rejected, and how its output was verified.

## Tools

- **Claude Code** (Claude Opus 5.5) in the desktop app, given my brief and architecture, and the autonomy to write, test, deploy and document the code within them. It worked in vertical slices and committed after each.
- **Supabase and Vercel MCP connectors**, used from the same session to create the database project, check its security advisor, link the GitHub repo to Vercel, read build logs and confirm deployments.
- **Claude's built-in browser** for clicking through the app locally and on the live URL, and for the screenshots in `docs/screenshots/`.
- `gh` CLI for the private GitHub repository.
- **ElevenLabs** for the walkthrough video's narration.

## Where AI materially helped

- **Speed on the plumbing.** Scaffold, schema, migration, seed, session handling, API error handling and the first 64 tests took about 15 minutes of wall-clock time. That left most of the timebox for the parts that matter: access rules, content integrity, conflict handling and UX.
- **Checking current versions instead of guessing.** It looked up package versions before installing (`prisma@latest` turned out to be an 8.0 release candidate, so 7.10.1 was pinned) and read the docs bundled with Next.js 16.5 rather than relying on memory. That surfaced the Cache Components default, which would have turned every "not found" into HTTP 200.
- **Reading library source before trusting it.** It read `@tiptap/html/server` to confirm that HTML from uploaded files is parsed with scripts and network loading disabled before using it for import.
- **Debugging infrastructure without secrets.** When the documented Supabase pooler host returned "tenant not found", it found the right cluster by probing with a deliberately wrong password ("tenant not found" means wrong host; "password authentication failed" means right host).

## What was changed or rejected

- **One endpoint for rename and save** → split into two, because zod's union error replaced precise validation messages with a generic one.
- **Resetting dialog state in effects** and a **self-recursive autosave callback** → both flagged by the React Compiler lint rules and rewritten: dialogs mount only while open, and autosave became a loop with retries driven by state. The loop is also easier to reason about.
- **Passing the database URL to Vercel through the connector** → blocked by Claude Code's own safety check, because it would have put the password into the AI transcript. Replaced with a gitignored file copied straight to the clipboard and pasted into the Vercel dashboard by me.
- **"View only" replacing the "Shared" badge** → reverted, because the brief asks for an owner/shared badge. The role moved into the card's secondary text.
- **StarterKit's trailing-paragraph extension** → disabled after a live check showed that clicking into a document counted as an edit, which could give a collaborator a false conflict.

## How correctness was verified

- **Automated tests (`npm test`, 75 tests):** the real route handlers run against Postgres in-process (PGlite) built from the production migrations. Every document operation runs as owner, editor, viewer, stranger and signed-out user. Refused requests are checked to change nothing, and a hidden document is checked to look identical to a missing one. Import tests generate real Word files with the `docx` package.
- **Tests checked for teeth:** six times I broke a rule on purpose (removing the access check, giving editors owner rights, removing the version check, dropping underline mapping in Word import, removing the sign-in check, letting viewers write). Each break failed between 1 and 5 tests.
- **HTTP checks against production with curl,** as each demo user: 404 vs 403 vs 401, role rules, import of all three sample files, 413/415 rejections.
- **Browser walk-throughs** locally and on the live URL: sign in, create and format, autosave, reload, import, share by email, switch user, "Shared with me", denied access, read-only viewer, conflicts in both directions, mobile layout.
- **Static checks:** `npm run lint`, `npm run typecheck` and `npm run build` clean before each deploy; Supabase's security advisor run after the migration.

## UX quality

The brief's UX list (loading, empty and error states, autosave status, active toolbar buttons, upload feedback, share dialog, owner/shared badges, visible signed-in user) was treated as a checklist and each item was seen in the browser, not just written. A design pass after the core was live added page-like previews on cards, a compact mobile editor bar and a login page that shows what the product is.

## Reliability

Content is validated against the editor's schema on every write, so the database can't hold a document the editor can't open. Saves are version-checked, so concurrent edits can't silently overwrite each other. Network and server errors retry automatically, and the status always says whether your work is saved. Limits are set below Vercel's request cap, so users see our message, not a platform error page.
