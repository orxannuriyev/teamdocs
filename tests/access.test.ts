import { beforeEach, describe, expect, it } from "vitest";
import * as documentRoute from "@/app/api/documents/[id]/route";
import * as contentRoute from "@/app/api/documents/[id]/content/route";
import * as shareRoute from "@/app/api/documents/[id]/shares/[userId]/route";
import * as sharesRoute from "@/app/api/documents/[id]/shares/route";
import * as documentsRoute from "@/app/api/documents/route";
import { db } from "@/server/db";
import { actAs, call, createTestDocument, createUser, doc, share } from "./helpers";

type User = Awaited<ReturnType<typeof createUser>>;

let owner: User, collaborator: User, stranger: User;
let id: string;

beforeEach(async () => {
  [owner, collaborator, stranger] = await Promise.all(["Olga", "Colin", "Sam"].map((n) => createUser(n)));
  id = (await createTestDocument(owner.id)).id;
  await share(id, collaborator.id);
});

/** Every operation on a document, and the status each kind of user should get. */
const operations = [
  { name: "open", owner: 200, shared: 200, run: () => call(documentRoute.GET, { id }) },
  {
    name: "rename",
    owner: 200,
    shared: 200,
    run: () => call(documentRoute.PATCH, { id }, { method: "PATCH", json: { title: "New" } }),
  },
  {
    name: "save content",
    owner: 200,
    shared: 200,
    run: () =>
      call(contentRoute.PUT, { id }, { method: "PUT", json: { content: doc("Hi"), baseVersion: 1 } }),
  },
  { name: "see who has access", owner: 200, shared: 200, run: () => call(sharesRoute.GET, { id }) },
  {
    name: "share",
    owner: 201,
    shared: 403,
    run: () => call(sharesRoute.POST, { id }, { json: { email: stranger.email } }),
  },
  {
    name: "remove someone's access",
    owner: 204,
    shared: 403,
    run: () => call(shareRoute.DELETE, { id, userId: collaborator.id }, { method: "DELETE" }),
  },
  {
    name: "delete",
    owner: 204,
    shared: 403,
    run: () => call(documentRoute.DELETE, { id }, { method: "DELETE" }),
  },
];

describe.each(operations)("$name", ({ owner: ownerStatus, shared: sharedStatus, run }) => {
  it(`returns ${ownerStatus} for the owner`, async () => {
    await actAs(owner);
    expect((await run()).status).toBe(ownerStatus);
  });

  it(`returns ${sharedStatus} for someone it's shared with`, async () => {
    await actAs(collaborator);
    expect((await run()).status).toBe(sharedStatus);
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
  it("change nothing", async () => {
    const before = await db.document.findUniqueOrThrow({ where: { id } });
    await actAs(stranger);
    for (const { run } of operations) await run();

    expect(await db.document.findUniqueOrThrow({ where: { id } })).toEqual(before);
    expect(await db.documentShare.count({ where: { documentId: id } })).toBe(1);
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
    expect(list.body.shared).toMatchObject([{ id, owner: { id: owner.id } }]);
    expect((await call(documentRoute.GET, { id })).body.document.isOwner).toBe(false);

    await actAs(owner);
    await call(shareRoute.DELETE, { id, userId: stranger.id }, { method: "DELETE" });

    await actAs(stranger);
    expect((await call(documentsRoute.GET, {})).body.shared).toEqual([]);
    expect((await call(documentRoute.GET, { id })).status).toBe(404);
  });

  it("is idempotent", async () => {
    await actAs(owner);
    for (let i = 0; i < 2; i++) {
      const result = await call(sharesRoute.POST, { id }, { json: { email: collaborator.email } });
      expect(result.status).toBe(201);
    }
    expect((await call(sharesRoute.GET, { id })).body.people).toHaveLength(1);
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
});
