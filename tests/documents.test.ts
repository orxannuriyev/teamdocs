import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import * as loginRoute from "@/app/api/auth/login/route";
import * as logoutRoute from "@/app/api/auth/logout/route";
import * as documentRoute from "@/app/api/documents/[id]/route";
import * as contentRoute from "@/app/api/documents/[id]/content/route";
import * as documentsRoute from "@/app/api/documents/route";
import { actAs, call, createTestDocument, createUser, doc } from "./helpers";

const save = (id: string, content: unknown, baseVersion = 1) =>
  call(contentRoute.PUT, { id }, { method: "PUT", json: { content, baseVersion } });

describe("signing in", () => {
  beforeEach(async () => {
    await createUser("Olga", await bcrypt.hash("correct horse", 4));
  });

  const login = (json: unknown) => call(loginRoute.POST, {}, { json });

  it("starts a session that signing out ends", async () => {
    expect((await call(documentsRoute.GET, {})).status).toBe(401);

    const result = await login({ email: "Olga@Test.example", password: "correct horse" });
    expect(result.status).toBe(200);
    expect(JSON.stringify(result.body)).not.toContain("passwordHash");
    expect((await call(documentsRoute.GET, {})).status).toBe(200);

    await call(logoutRoute.POST, {}, { method: "POST" });
    expect((await call(documentsRoute.GET, {})).status).toBe(401);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const wrongPassword = await login({ email: "olga@test.example", password: "nope" });
    const unknownEmail = await login({ email: "who@test.example", password: "nope" });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail).toEqual(wrongPassword);
  });
});

describe("documents", () => {
  let id: string;

  beforeEach(async () => {
    const user = await createUser("Olga");
    await actAs(user);
    id = (await createTestDocument(user.id)).id;
  });

  it("keep their formatting after saving and reopening", async () => {
    const content = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Agenda" }] },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [
                    { type: "text", text: "Bold and underlined", marks: [{ type: "bold" }, { type: "underline" }] },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    expect((await save(id, content)).body.document.version).toBe(2);
    expect((await call(documentRoute.GET, { id })).body.document.content).toEqual(content);
    expect((await call(documentsRoute.GET, {})).body.owned[0].excerpt).toBe("# Agenda\n• Bold and underlined");
  });

  it("refuse a save based on an outdated version and keep the newer content", async () => {
    await save(id, doc("First"));
    const stale = await save(id, doc("Second"));
    expect(stale).toMatchObject({
      status: 409,
      body: { error: { code: "version_conflict", currentVersion: 2 } },
    });
    expect((await call(documentRoute.GET, { id })).body.document.content).toEqual(doc("First"));
  });

  it("accept only one of two saves made at the same moment", async () => {
    const results = await Promise.all([save(id, doc("A")), save(id, doc("B"))]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
  });

  it.each([
    ["an unknown node type", { type: "doc", content: [{ type: "iframe" }] }],
    ["text directly in the document", { type: "doc", content: [{ type: "text", text: "x" }] }],
    ["an empty document node", { type: "doc" }],
    ["characters Postgres can't store", doc("a\0b")],
    ["something that isn't a document", "hello"],
  ])("reject %s", async (_, content) => {
    expect((await save(id, content)).status).toBe(400);
  });

  it("reject content over the size limit", async () => {
    expect((await save(id, doc("x".repeat(3 * 1024 * 1024)))).status).toBe(413);
  });

  it.each([
    ["  Trimmed  ", 200, "Trimmed"],
    ["   ", 400, undefined],
    ["x".repeat(201), 400, undefined],
  ])("validate the title %j", async (title, status, saved) => {
    const result = await call(documentRoute.PATCH, { id }, { method: "PATCH", json: { title } });
    expect(result.status).toBe(status);
    expect(result.body.document?.title).toBe(saved);
  });

  it("answer malformed JSON with 400, not a crash", async () => {
    const request = new Request("http://test.local", { method: "PATCH", body: "{" });
    const response = await documentRoute.PATCH(request, { params: Promise.resolve({ id }) });
    expect(response.status).toBe(400);
  });
});
