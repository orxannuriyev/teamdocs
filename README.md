# Teamdocs

A small collaborative document editor for internal teams. Write rich-text documents in the browser, import Word, Markdown and text files, and share documents with teammates. Built by Orkhan Nuriyev for the Ajaia "AI-Native Full Stack Developer" take-home: I designed the architecture and directed the work, and Claude Code wrote the code ([how](docs/AI_WORKFLOW.md)).

**Live:** https://teamdocs-gules.vercel.app · **Video:** https://youtu.be/gwamEQz731o · **Code:** https://github.com/orxannuriyev/teamdocs

![Dashboard](docs/screenshots/2-dashboard.jpg)

## Try it

Sign in with any demo account; the login page lists them, and one click signs you in.

| Name | Email | Password |
| --- | --- | --- |
| Alice Moreno | alice@teamdocs.example | `teamdocs-demo` |
| Ben Carter | ben@teamdocs.example | `teamdocs-demo` |
| Chloe Park | chloe@teamdocs.example | `teamdocs-demo` |

The seeded data shows every access case:

- Alice owns *Customer portal launch plan* (shared with Ben as an editor) and *Interview notes, support lead* (private).
- Ben owns *Weekly ops review*, shared with Alice as an **editor** and Chloe as a **viewer**.
- Chloe owns *Office move checklist* (private). She can read Ben's review but not edit it, and can't open Alice's documents at all.

Sample files for import are in [`samples/`](samples): a Word file, a Markdown file and a text file.

> **First load may be slow.** The database is on Supabase's free plan, which pauses after a week without activity. If a page shows "This page couldn't load", wait a few seconds and try again; if it keeps failing, the project needs to be restored from the Supabase dashboard.

## What it does

- **Documents:** create, rename (from the dashboard or the title field), edit, delete. Autosaves 0.8 s after you stop typing, with a "Saving… / Saved" status and a warning before closing a tab with unsaved changes.
- **Formatting:** bold, italic, underline, strikethrough, headings 1–3, bulleted and numbered lists (nested with Tab), quotes, code blocks, divider lines, undo/redo. Toolbar buttons show what's active; the usual keyboard shortcuts work.
- **Import:** Word (.docx), Markdown (.md) and plain text (.txt) files, **up to 2 MB**, become new documents you own. Headings, bold, italic, underline, links and (nested) lists are kept. Images are left out and tables become one paragraph per cell; the app tells you when that happened. Other file types and larger files are refused with a message saying why.
- **Sharing with roles:** the owner shares by email or by picking a teammate, as an **editor** (can edit and rename) or a **viewer** (read only), and can change roles or remove access later. Only the owner can share or delete. The dashboard splits **My documents** and **Shared with me**; cards show an Owner or Shared badge, who owns the document and your role. Viewers get a read-only page with no toolbar.
- **Concurrent edits:** if two people edit the same document, the second save is refused instead of overwriting the first, and the editor asks whether to keep your version or load theirs.
- **Works on phones:** the editor bar collapses to one row and the toolbar scrolls sideways.
- **Access control on the server:** every API route and page checks access through one function. No access → 404 (same as a missing document), not enough access (a viewer saving, an editor deleting) → 403, signed out → 401.

## Run it locally

Requires Node.js 22.12+ and a Postgres database (a free Supabase project works).

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

- `DATABASE_URL`: Supabase → your project → **Connect** → transaction pooler (port 6543), with `?pgbouncer=true&sslmode=require&uselibpqcompat=true`.
- `DIRECT_URL`: the session pooler (port 5432) with `?sslmode=require&uselibpqcompat=true`. Used for migrations and seeding.
- `SESSION_SECRET`: any random string of 32+ characters, e.g. from `openssl rand -base64 32`.

Then create the tables, add the demo data and start the app:

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Open http://localhost:3000. The seed is safe to run again: it resets the demo passwords and the demo sharing shown above, but doesn't duplicate documents or overwrite edits.

Any Postgres works; for a local one, set both URLs to e.g. `postgresql://localhost:5432/teamdocs`.

## Tests

```bash
npm test
```

75 tests, no database or setup needed: they run the real API route handlers against Postgres compiled to WebAssembly ([PGlite](https://pglite.dev)), built from the same migration files as production. They cover:

- **Access rules:** every operation (open, rename, save, see access, share, unshare, delete) as the owner, an editor, a viewer, a stranger and a signed-out user, including that refused requests change nothing and that a hidden document looks exactly like a missing one.
- **Sharing and roles:** shared documents appear in and disappear from "Shared with me"; sharing is idempotent; changing a viewer to an editor takes effect at once; unknown emails, unknown roles and sharing with yourself are refused.
- **Documents:** formatting survives save and reload; stale saves get 409; two simultaneous saves can't both win; invalid content, oversized content and bad titles are refused.
- **Sign-in:** sessions start and end; a wrong password and an unknown email get identical answers.
- **Import:** structure kept from Markdown and Word (generated in the test with the `docx` package), scripts and `javascript:` links dropped, UTF-16 text decoded, and unsupported, oversized, empty, fake and binary files refused without creating anything.

Other checks:

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm run build
```

## Deploying

Vercel builds from GitHub on every push to `main` (`npm run build` runs `prisma generate` first). The project needs `DATABASE_URL` and `SESSION_SECRET`. Migrations are applied from a developer machine with `npm run db:migrate`, not during the build, so a failed build can never leave the database half-migrated.

## Known limitations

- **The free Supabase project pauses** after about a week without activity, and the demo is unusable until it's restored from the Supabase dashboard.
- **No real-time co-editing.** Two people can edit at once, but changes aren't merged live: the second save gets a conflict prompt.
- **No images or tables** in documents (imported tables keep their text).
- **Demo-grade auth:** seeded accounts only, no sign-up or password reset, no rate limiting on login. Sessions last 7 days and can't be revoked individually.
- **Import is capped at 2 MB per file** and documents at 3 MB of content, to stay under Vercel's 4.5 MB request limit.
- **Database TLS is encrypted but the certificate isn't verified** against Supabase's CA.

## Screenshots

All taken on the live site: [sign in](docs/screenshots/1-login.jpg), [dashboard](docs/screenshots/2-dashboard.jpg), [editor](docs/screenshots/3-editor.jpg), [share dialog with roles](docs/screenshots/4-share-dialog.jpg), [read-only view for a viewer](docs/screenshots/5-viewer-read-only.jpg), [document that isn't shared with you](docs/screenshots/6-not-shared-404.jpg), [Word import with notes](docs/screenshots/7-word-import.jpg), [phone](docs/screenshots/8-mobile-editor.jpg).

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack, data model, access rules, what was cut and what's next
- [docs/DECISIONS.md](docs/DECISIONS.md): every decision made during the build, with alternatives
- [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md) and [docs/AI_LOG.md](docs/AI_LOG.md): how AI was used, and what it got wrong
- [docs/PLAN.md](docs/PLAN.md): the plan written before building
- [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md): outline of the walkthrough video
- [SUBMISSION.md](SUBMISSION.md): what's included and where
