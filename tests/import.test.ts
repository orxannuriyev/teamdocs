import type { JSONContent } from "@tiptap/core";
import { Document, HeadingLevel, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";
import { describe, expect, it } from "vitest";
import * as documentRoute from "@/app/api/documents/[id]/route";
import * as importRoute from "@/app/api/documents/import/route";
import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { db } from "@/server/db";
import { importFile } from "@/server/import";
import { actAs, call, createUser } from "./helpers";

const file = (name: string, ...parts: BlobPart[]) => new File(parts, name);

/** A compact outline such as `h1(Title)` or `bulletList(listItem(p(One)))`, to compare structure. */
function outline(node: JSONContent): string {
  if (node.type === "text") {
    const marks = (node.marks ?? []).map((mark) => mark.type).sort();
    return marks.length > 0 ? `${marks.join("+")}[${node.text}]` : (node.text ?? "");
  }
  if (node.type === "hardBreak") return "↵";
  const children = (node.content ?? []).map(outline);
  if (node.type === "doc") return children.join(" ");
  const name = { heading: `h${node.attrs?.level}`, paragraph: "p" }[node.type ?? ""] ?? node.type;
  return `${name}(${children.join("")})`;
}

describe("Markdown import", () => {
  it("keeps headings, inline formatting and nested lists", async () => {
    const source = [
      "# Title",
      "Some **bold**, *italic* and ***both***.",
      "",
      "- One",
      "  - Nested",
      "- Two",
      "",
      "1. First",
      "2. Second",
      "",
      "##### Deep heading",
    ].join("\n");
    const { title, content, notes } = await importFile(file("Team notes.md", source));

    expect(title).toBe("Team notes");
    expect(notes).toEqual([]);
    expect(outline(content)).toBe(
      "h1(Title) p(Some bold[bold], italic[italic] and bold+italic[both].) " +
        "bulletList(listItem(p(One)bulletList(listItem(p(Nested))))listItem(p(Two))) " +
        "orderedList(listItem(p(First))listItem(p(Second))) h3(Deep heading)",
    );
  });

  it("drops scripts and unsafe links", async () => {
    const source = "Hi <script>alert(1)</script>[click](javascript:alert(1)) [ok](https://example.com)";
    const { content } = await importFile(file("x.md", source));
    const json = JSON.stringify(content);
    expect(json).not.toMatch(/alert|script/);
    expect(json).toContain("https://example.com");
  });

  it("keeps table text and says what was lost", async () => {
    const source = "| A | B |\n|---|---|\n| 1 | 2 |\n\n![chart](c.png)\n\n- [x] done\n- [ ] open";
    const { content, notes } = await importFile(file("x.md", source));
    expect(outline(content)).toMatch(/^p\(A\) p\(B\) p\(1\) p\(2\)/);
    expect(outline(content)).toMatch(/☑ done.*☐ open/);
    expect(notes).toHaveLength(2);
  });
});

describe("text import", () => {
  it("splits paragraphs on blank lines and keeps single line breaks", async () => {
    const { content } = await importFile(file("a.txt", "One\r\nstill one\r\n\r\n\r\nTwo # not a heading"));
    expect(outline(content)).toBe("p(One↵still one) p(Two # not a heading)");
  });

  it("reads UTF-16 files from Notepad", async () => {
    const bytes = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Žluťoučký", "utf16le")]);
    expect(outline((await importFile(file("a.txt", bytes))).content)).toBe("p(Žluťoučký)");
  });
});

describe("Word import", () => {
  it("keeps headings, formatting and lists, and flattens tables", async () => {
    const numbered = { reference: "steps", level: 0 };
    const word = new Document({
      numbering: {
        config: [{ reference: "steps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1." }] }],
      },
      sections: [
        {
          children: [
            new Paragraph({ text: "Report", heading: HeadingLevel.HEADING_1 }),
            new Paragraph({
              children: [
                new TextRun({ text: "bold", bold: true }),
                new TextRun(" "),
                new TextRun({ text: "italic", italics: true }),
                new TextRun(" "),
                new TextRun({ text: "underlined", underline: {} }),
              ],
            }),
            new Paragraph({ text: "Point", bullet: { level: 0 } }),
            new Paragraph({ text: "Step", numbering: numbered }),
            new Table({
              rows: [new TableRow({ children: ["L", "R"].map((t) => new TableCell({ children: [new Paragraph(t)] })) })],
            }),
          ],
        },
      ],
    });
    const { title, content, notes } = await importFile(file("Q4 Report.DOCX", new Uint8Array(await Packer.toBuffer(word))));

    expect(title).toBe("Q4 Report");
    expect(outline(content)).toBe(
      "h1(Report) p(bold[bold] italic[italic] underline[underlined]) " +
        "bulletList(listItem(p(Point))) orderedList(listItem(p(Step))) p(L) p(R)",
    );
    expect(notes).toEqual([expect.stringContaining("Tables")]);
  });
});

describe("upload endpoint", () => {
  const upload = (upload?: File) => {
    const form = new FormData();
    if (upload) form.set("file", upload);
    return call(importRoute.POST, {}, { form });
  };

  it("creates a document the uploader owns and can open", async () => {
    await actAs(await createUser("Olga"));
    const { status, body } = await upload(file("Plan.md", "# Hello"));
    expect(status).toBe(201);

    const opened = await call(documentRoute.GET, { id: body.document.id });
    expect(opened.body.document).toMatchObject({ title: "Plan", role: "owner" });
    expect(outline(opened.body.document.content)).toBe("h1(Hello)");
  });

  it.each([
    ["an unsupported type", file("photo.pdf", "x"), 415, "unsupported_file_type"],
    ["a file over the limit", file("big.txt", "x".repeat(MAX_UPLOAD_BYTES + 1)), 413, "file_too_large"],
    ["an empty file", file("empty.md"), 422, "empty_file"],
    ["a fake Word file", file("fake.docx", "not a zip"), 422, "unreadable_file"],
    ["a binary file named .txt", file("image.txt", new Uint8Array([0x89, 0x50, 0, 0xff])), 422, "unreadable_file"],
    ["no file at all", undefined, 400, "missing_file"],
  ])("rejects %s without creating anything", async (_, badFile, status, code) => {
    await actAs(await createUser("Olga"));
    expect(await upload(badFile)).toMatchObject({ status, body: { error: { code } } });
    expect(await db.document.count()).toBe(0);
  });

  it("requires signing in", async () => {
    await actAs(null);
    expect((await upload(file("a.md", "x"))).status).toBe(401);
  });
});
