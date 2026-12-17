import { beforeEach, describe, expect, it } from "vitest";
import * as documentRoute from "@/app/api/documents/[id]/route";
import * as contentRoute from "@/app/api/documents/[id]/content/route";
import * as shareRoute from "@/app/api/documents/[id]/shares/[userId]/route";
import * as sharesRoute from "@/app/api/documents/[id]/shares/route";
import * as documentsRoute from "@/app/api/documents/route";
import { db } from "@/server/db";
import { actAs, call, createTestDocument, createUser, doc, share } from "./helpers";

type User = Awaited<ReturnType<typeof createUser>>;

let owner: User, editor: User, viewer: User, stranger: User;
let id: string;

beforeEach(async () => {
  [owner, editor, viewer, stranger] = await Promise.all(
    ["Olga", "Eddie", "Vera", "Sam"].map((name) => createUser(name)),
  );
  id = (await createTestDocument(owner.id)).id;
  await share(id, editor.id, "EDITOR");
  await share(id, viewer.id, "VIEWER");
});

/** Every operation on a document, and the status each kind of user should get. */
const operations = [
  { name: "open", owner: 200, editor: 200, viewer: 200, run: () => call(documentRoute.GET, { id }) },
  {
    name: "rename",
    owner: 200,
    editor: 200,
    viewer: 403,
    run: () => call(documentRoute.PATCH, { id }, { method: "PATCH", json: { title: "New" } }),
  },
  {
    name: "save content",
    owner: 200,
    editor: 200,
    viewer: 403,
    run: () =>
      call(contentRoute.PUT, { id }, { method: "PUT", json: { content: doc("Hi"), baseVersion: 1 } }),
  },
  {
    name: "see who has access",
    owner: 200,
    editor: 200,
    viewer: 200,
    run: () => call(sharesRoute.GET, { id }),
  },
  {
    name: "share",
    owner: 201,
    editor: 403,
    viewer: 403,
    run: () => call(sharesRoute.POST, { id }, { json: { email: stranger.email } }),
  },
  {
    name: "remove someone's access",
    owner: 204,
    editor: 403,
    viewer: 403,
    run: () => call(shareRoute.DELETE, { id, userId: editor.id }, { method: "DELETE" }),
  },
  {
    name: "delete",
    owner: 204,
    editor: 403,
    viewer: 403,
    run: () => call(documentRoute.DELETE, { id }, { method: "DELETE" }),
  },
];

describe.each(operations)("$name", ({ owner: ownerStatus, editor: editorStatus, viewer: viewerStatus, run }) => {
  it(`returns ${ownerStatus} for the owner`, async () => {
    await actAs(owner);
    expect((await run()).status).toBe(ownerStatus);
  });

  it(`returns ${editorStatus} for an editor`, async () => {
    await actAs(editor);
    expect((await run()).status).toBe(editorStatus);
  });

  it(`returns ${viewerStatus} for a viewer`, async () => {
    await actAs(viewer);
    expect((await run()).status).toBe(viewerStatus);
  });

  it("returns 404 for anyone else", async () => {
    await actAs(stranger);
    expect((await run()).status).toBe(404);
  });

  it("returns 401 when signed out", async () => {
    await actAs(null);
    expect((await run()).status).toBe(401);
  });
});

describe("refused requests", () => {
  it.each([
    ["a stranger", () => stranger],
    ["a viewer", () => viewer],
  ])("change nothing when made by %s", async (_, who) => {
    const before = await db.document.findUniqueOrThrow({ where: { id } });
    await actAs(who());
    for (const { name, run } of operations) if (name !== "open" && name !== "see who has access") await run();

    expect(await db.document.findUniqueOrThrow({ where: { id } })).toEqual(before);
    expect(await db.documentShare.count({ where: { documentId: id } })).toBe(2);
  });

  it("look the same for a hidden document and one that doesn't exist", async () => {
    await actAs(stranger);
    const hidden = await call(documentRoute.GET, { id });
    const missing = await call(documentRoute.GET, { id: crypto.randomUUID() });
    const malformed = await call(documentRoute.GET, { id: "not-a-uuid" });
    expect(hidden).toEqual(missing);
    expect(hidden).toEqual(malformed);
  });
});

describe("sharing", () => {
  it("moves a document into the other person's shared list, and removing access takes it out", async () => {
    await actAs(owner);
    const shared = await call(sharesRoute.POST, { id }, { json: { email: " SAM@test.example " } });
    expect(shared.body.person.id).toBe(stranger.id);

    await actAs(stranger);
    const list = await call(documentsRoute.GET, {});
    expect(list.body.owned).toEqual([]);
    expect(list.body.shared).toMatchObject([{ id, owner: { id: owner.id }, role: "editor" }]);
    expect((await call(documentRoute.GET, { id })).body.document.role).toBe("editor");

    await actAs(owner);
    await call(shareRoute.DELETE, { id, userId: stranger.id }, { method: "DELETE" });

    await actAs(stranger);
    expect((await call(documentsRoute.GET, {})).body.shared).toEqual([]);
    expect((await call(documentRoute.GET, { id })).status).toBe(404);
  });

  it("is idempotent", async () => {
    await actAs(owner);
    for (let i = 0; i < 2; i++) {
      const result = await call(sharesRoute.POST, { id }, { json: { email: editor.email } });
      expect(result.status).toBe(201);
    }
    expect((await call(sharesRoute.GET, { id })).body.people).toHaveLength(2);
  });

  it("lets the owner change someone's role, which takes effect at once", async () => {
    await actAs(viewer);
    expect((await call(documentsRoute.GET, {})).body.shared[0].role).toBe("viewer");
    const save = () =>
      call(contentRoute.PUT, { id }, { method: "PUT", json: { content: doc("Vera was here"), baseVersion: 1 } });
    expect((await save()).status).toBe(403);

    await actAs(owner);
    const promoted = await call(sharesRoute.POST, { id }, { json: { email: viewer.email, role: "editor" } });
    expect(promoted.body.person.role).toBe("editor");
    expect((await call(sharesRoute.GET, { id })).body.people).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: viewer.id, role: "editor" })]),
    );

    await actAs(viewer);
    expect((await save()).status).toBe(200);
    expect((await call(documentRoute.GET, { id })).body.document.role).toBe("editor");
  });

  it("explains why a viewer can't edit", async () => {
    await actAs(viewer);
    const result = await call(documentRoute.PATCH, { id }, { method: "PATCH", json: { title: "Mine" } });
    expect(result.body.error.message).toMatch(/view this document but not edit/);
  });

  it.each([
    ["an unknown person", "nobody@test.example", 404, "user_not_found"],
    ["the owner", "olga@test.example", 400, "already_owner"],
    ["something that isn't an email", "colin", 400, "invalid_request"],
  ])("rejects %s", async (_, email, status, code) => {
    await actAs(owner);
    const result = await call(sharesRoute.POST, { id }, { json: { email } });
    expect(result).toMatchObject({ status, body: { error: { code } } });
  });

  it("rejects an unknown role", async () => {
    await actAs(owner);
    const result = await call(sharesRoute.POST, { id }, { json: { email: stranger.email, role: "admin" } });
    expect(result).toMatchObject({ status: 400, body: { error: { code: "invalid_request" } } });
    expect(await db.documentShare.count({ where: { userId: stranger.id } })).toBe(0);
  });
});
