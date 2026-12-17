/**
 * Writes the example files in samples/, for trying out import. Run with: npx tsx scripts/make-samples.mts
 */
import { writeFileSync } from "node:fs";
import { Document, HeadingLevel, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";

const word = new Document({
  numbering: {
    config: [{ reference: "steps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1." }] }],
  },
  sections: [
    {
      children: [
        new Paragraph({ text: "Vendor review: support tooling", heading: HeadingLevel.TITLE }),
        new Paragraph({
          children: [
            new TextRun("This file tests Word import. It has "),
            new TextRun({ text: "bold", bold: true }),
            new TextRun(", "),
            new TextRun({ text: "italic", italics: true }),
            new TextRun(" and "),
            new TextRun({ text: "underlined", underline: {} }),
            new TextRun(" text, headings, lists and a table."),
          ],
        }),
        new Paragraph({ text: "What we need", heading: HeadingLevel.HEADING_1 }),
        new Paragraph({ text: "Shared inbox with assignment rules", bullet: { level: 0 } }),
        new Paragraph({ text: "Reporting on first reply time", bullet: { level: 0 } }),
        new Paragraph({ text: "Weekly export to the data warehouse", bullet: { level: 1 } }),
        new Paragraph({ text: "Next steps", heading: HeadingLevel.HEADING_2 }),
        new Paragraph({ text: "Book demos with the two shortlisted vendors", numbering: { reference: "steps", level: 0 } }),
        new Paragraph({ text: "Collect security questionnaires", numbering: { reference: "steps", level: 0 } }),
        new Paragraph({ text: "Decide by the end of the month", numbering: { reference: "steps", level: 0 } }),
        new Paragraph({ text: "Pricing", heading: HeadingLevel.HEADING_3 }),
        new Table({
          rows: [
            ["Vendor", "Per seat"],
            ["Helpline", "$29"],
            ["Deskful", "$34"],
          ].map(
            (cells) => new TableRow({ children: cells.map((text) => new TableCell({ children: [new Paragraph(text)] })) }),
          ),
        }),
      ],
    },
  ],
});

writeFileSync("samples/vendor-review.docx", await Packer.toBuffer(word));

writeFileSync(
  "samples/release-checklist.md",
  `# Release checklist

Use this file to test **Markdown** import: headings, *emphasis*, lists and links.

## Before the release

1. Freeze the \`main\` branch
2. Run the full test suite
   - unit tests
   - end-to-end tests
3. Write the [changelog](https://keepachangelog.com)

## On the day

- [x] Tell the support team
- [ ] Post in #announcements

> Roll back first, investigate second.

### Commands

\`\`\`
npm run build
npm run deploy
\`\`\`
`,
);

writeFileSync(
  "samples/meeting-notes.txt",
  `Meeting notes, December 18

Attendees: Alice, Ben, Chloe
Location: Room 4

Blank lines separate paragraphs.
A single line break stays a line break inside the paragraph.

Next meeting: January 8.
`,
);

console.log("Wrote samples/vendor-review.docx, samples/release-checklist.md, samples/meeting-notes.txt");
