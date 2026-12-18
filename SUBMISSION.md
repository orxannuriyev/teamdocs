# Submission: Teamdocs

Take-home for the Ajaia "AI-Native Full Stack Developer" role.

## Links

- **Live app:** https://teamdocs-gules.vercel.app
- **Walkthrough video (4 min):** https://youtu.be/gwamEQz731o (also in [VIDEO_URL.txt](VIDEO_URL.txt))
- **GitHub:** https://github.com/orxannuriyev/teamdocs
- **Source:** this folder (the zip excludes `node_modules`, `.next`, generated code and every `.env` file)

## Test accounts

All use the password `teamdocs-demo`. The login page lists them; one click signs in.

| Account | What it shows |
| --- | --- |
| alice@teamdocs.example | Owner of a shared and a private document; editor on Ben's document |
| ben@teamdocs.example | Owner who shared with an editor and a viewer; editor on Alice's document |
| chloe@teamdocs.example | Viewer: can read Ben's document but not edit it; Alice's documents return 404 |

Files to try importing are in [`samples/`](samples).

## What works

- Create, rename, edit, autosave, reopen and delete documents. Rich text: bold, italic, underline, strikethrough, headings 1–3, bulleted and numbered lists, quotes, code blocks, dividers.
- Import .docx, .md and .txt files up to 2 MB into new documents, keeping headings, emphasis, underline, links and nested lists. Unsupported or oversized files are refused with a reason. Lost content (images, tables) is reported.
- Sharing by email or from a list of teammates, as editor or viewer. Roles can be changed and access removed. **My documents** and **Shared with me** are separate.
- Access enforced on the server for every read and write through one function: 404 without access, 403 without enough access, 401 when signed out.
- Concurrent edits can't silently overwrite each other: a version check plus a "keep mine / load theirs" prompt.
- Persistence in Postgres (Supabase); survives refresh and redeploy.
- 75 automated tests (access matrix, sharing, roles, documents, sign-in, import). Lint, type check and production build are clean.

## Stretch feature

**Viewer and editor roles**, chosen because it deepens the access model rather than adding a separate feature. Reasons and alternatives are in [docs/DECISIONS.md](docs/DECISIONS.md).

## What was cut

Real-time co-editing and presence, images and tables in documents, sign-up and password reset, login rate limiting, version history and export. Reasons are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#what-was-cut-and-why).

## What is incomplete

Nothing in the core brief is partial. These are the known gaps inside the chosen scope:

- Links can be imported and pasted, but the toolbar has no button to add one.
- Import keeps the text of tables and drops images, and says so; documents can't contain either.
- The editor and import flows are checked by API-level tests and by hand, not by end-to-end browser tests.

## Next, with another 2–4 hours

1. Real-time co-editing with Yjs over a small websocket service, plus presence avatars.
2. Version history: a snapshot every few saves, with restore from a side panel.
3. Login rate limiting and an audit trail for sharing changes.
4. End-to-end browser tests (Playwright) for the editor and import flows.

Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#with-24-more-hours).

## What's included

| Item | Where |
| --- | --- |
| Source code | `src/` (app, API routes, server logic), `prisma/` (schema, migrations, seed), `tests/`, `scripts/` |
| Setup and run instructions | [README.md](README.md) |
| Architecture note | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| AI workflow note | [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md) |
| Decisions with alternatives | [docs/DECISIONS.md](docs/DECISIONS.md) |
| Development log | [docs/AI_LOG.md](docs/AI_LOG.md) |
| Walkthrough video link | [VIDEO_URL.txt](VIDEO_URL.txt) |
| Walkthrough outline | [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) |
| Screenshots | [docs/screenshots/](docs/screenshots) (8 screens from the live site) |
| Sample files for import | [samples/](samples) (.docx, .md, .txt) |
| Environment template | `.env.example` (no secrets in the repo) |
| Live app and test accounts | Top of this file |

## Where to look

| File | Contents |
| --- | --- |
| [README.md](README.md) | Setup, file types and limits, tests, known limitations |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, data model, access rules, request flow, what's next |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Each decision with its alternatives |
| [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md) | How AI was used and how its output was verified |
| [docs/AI_LOG.md](docs/AI_LOG.md) | Running log: where AI helped, bugs it caught and made |
| [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) | Outline of the walkthrough |
| [docs/screenshots/](docs/screenshots) | Screens from the live site |
| `src/server/documents.ts` | `getDocumentForUser`, the single access check |
| `tests/access.test.ts` | The access matrix |

## Known limitations

The database is on Supabase's free plan, which pauses after about a week without activity; the first request after a pause may fail until the project is restored. Full list in the [README](README.md#known-limitations).
