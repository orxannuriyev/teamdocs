import type { JSONContent } from "@tiptap/core";
import type { ShareRole } from "../src/generated/prisma/client";

/** Demo accounts are deliberately public: they are listed in the README and on the login page. */
export { DEMO_PASSWORD, DEMO_USERS } from "../src/lib/demo-accounts";

const text = (value: string, ...marks: string[]): JSONContent => ({
  type: "text",
  text: value,
  ...(marks.length > 0 && { marks: marks.map((type) => ({ type })) }),
});
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const h = (level: number, value: string): JSONContent => ({
  type: "heading",
  attrs: { level },
  content: [text(value)],
});
const list = (type: "bulletList" | "orderedList", ...items: JSONContent[][]): JSONContent => ({
  type,
  content: items.map((item) => ({ type: "listItem", content: [p(...item)] })),
});
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });

type DemoDocument = {
  id: string;
  owner: string;
  sharedWith: { email: string; role: ShareRole }[];
  title: string;
  content: JSONContent;
};

/** Fixed ids let the seed run again without duplicating documents or undoing anyone's edits. */
export const DEMO_DOCUMENTS: DemoDocument[] = [
  {
    id: "a1a1a1a1-0000-4000-8000-000000000001",
    owner: "alice@teamdocs.example",
    sharedWith: [{ email: "ben@teamdocs.example", role: "EDITOR" }],
    title: "Customer portal launch plan",
    content: doc(
      h(1, "Customer portal launch plan"),
      p(
        text("We open the new portal to "),
        text("all existing customers", "bold"),
        text(" on February 2. This page tracks what has to be true before then."),
      ),
      h(2, "Before launch"),
      list(
        "orderedList",
        [text("Finish the billing migration and "), text("reconcile every invoice", "underline")],
        [text("Run the support team through the new ticket view")],
        [text("Load test sign-in at three times the normal Monday peak")],
      ),
      h(2, "Open questions"),
      list(
        "bulletList",
        [text("Do we keep the old portal read-only for 30 or 60 days?")],
        [text("Who approves the announcement email? "), text("Ben to confirm.", "italic")],
      ),
    ),
  },
  {
    id: "a1a1a1a1-0000-4000-8000-000000000002",
    owner: "alice@teamdocs.example",
    sharedWith: [],
    title: "Interview notes, support lead",
    content: doc(
      p(text("Private to Alice. Nobody else can open this one.", "italic")),
      h(2, "What stood out"),
      list(
        "bulletList",
        [text("Rebuilt an on-call rota for a team of 12 and cut weekend pages by half")],
        [text("Asks good questions about why a process exists before changing it")],
      ),
      h(2, "Follow up"),
      p(text("Ask about experience with handing over documentation between shifts.")),
    ),
  },
  {
    id: "b2b2b2b2-0000-4000-8000-000000000001",
    owner: "ben@teamdocs.example",
    sharedWith: [
      { email: "alice@teamdocs.example", role: "EDITOR" },
      { email: "chloe@teamdocs.example", role: "VIEWER" },
    ],
    title: "Weekly ops review",
    content: doc(
      h(1, "Weekly ops review"),
      p(text("Add your line before Thursday noon. Keep it to one sentence each.")),
      p(text("Alice can edit this page. Chloe can only read it.", "italic")),
      h(2, "This week"),
      list(
        "bulletList",
        [text("Support: ", "bold"), text("median first reply is down to 41 minutes")],
        [text("Infrastructure: ", "bold"), text("database upgrade moved to Saturday, 07:00 UTC")],
        [text("Finance: ", "bold"), text("December invoices go out on the 28th")],
      ),
    ),
  },
  {
    id: "c3c3c3c3-0000-4000-8000-000000000001",
    owner: "chloe@teamdocs.example",
    sharedWith: [],
    title: "Office move checklist",
    content: doc(
      h(1, "Office move checklist"),
      list(
        "orderedList",
        [text("Confirm the lift booking with building management")],
        [text("Label desks and monitors by floor")],
        [text("Cancel the old internet line "), text("after", "bold"), text(" the new one is tested")],
      ),
    ),
  },
];
