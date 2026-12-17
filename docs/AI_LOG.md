# AI log

Running notes, written as I went. Tooling: Claude Code (Claude Opus 5.5) working autonomously in a terminal, with the Supabase and Vercel MCP connectors.

## Where AI sped things up

- Provisioning: listed Supabase organizations and projects, checked the cost ($0), and created the project through the Supabase connector without leaving the terminal.
- Version checks before writing code: `npm view` showed that `prisma@latest` is an 8.0 release candidate while `@prisma/client` is 7.10.1, so both were pinned to 7.10.1 before anything was generated.
- Read the docs bundled with Next.js 16.5 (`node_modules/next/dist/docs`) instead of relying on memory, which surfaced the Cache Components default and its effect on 404 status codes.
- Read `@tiptap/html/server` source to confirm that HTML parsing runs with JavaScript, iframes and resource loading disabled before using it on uploaded files.

## Bugs introduced and how they were caught

- One PATCH endpoint for both rename and content save: zod's union replaced the specific validation message with a generic one. Caught while reading the schema before running it; split into two endpoints.

## How correctness was verified

- `npm test`: 64 tests calling real route handlers against PGlite.
- The tests were checked for teeth by breaking the code on purpose, one change at a time, and confirming each break fails at least one test:
  - removing the "no access → 404" check: 4 failures
  - giving shared users owner rights: 3 failures
  - removing the version check from saves: 2 failures
  - removing the underline style mapping from Word import: 1 failure
  - removing the sign-in check from `userRoute`: 4+ failures
