"use client";

import { FilePlus2, MoreHorizontal } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { ImportButton, type ImportStatus } from "@/components/import-button";
import { ShareDialog } from "@/components/share-dialog";
import { api, ApiRequestError } from "@/lib/api-client";
import { formatEdited } from "@/lib/format";
import { IMPORT_HINT, MAX_TITLE_LENGTH } from "@/lib/limits";
import { firstName, personColor } from "@/lib/people";
import type { DocumentLists, DocumentSummary } from "@/lib/types";

type Action = { kind: "rename" | "share" | "delete"; document: DocumentSummary } | null;

export function DocumentsView({ lists }: { lists: DocumentLists }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState<ImportStatus>(null);
  const [action, setAction] = useState<Action>(null);

  async function createDocument() {
    setCreating(true);
    setStatus(null);
    try {
      const { document } = await api<{ document: { id: string } }>("/api/documents", { method: "POST", json: {} });
      router.push(`/documents/${document.id}`);
    } catch (caught) {
      setStatus({ kind: "error", message: caught instanceof ApiRequestError ? caught.message : "Couldn't create a document." });
      setCreating(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Documents</h1>
          <p className="mt-1 text-sm text-muted">Write here, or import {IMPORT_HINT}.</p>
        </div>
        <div className="flex gap-2">
          <ImportButton onStatus={setStatus} />
          <Button variant="primary" onClick={createDocument} disabled={creating}>
            <FilePlus2 className="size-4" aria-hidden />
            {creating ? "Creating…" : "New document"}
          </Button>
        </div>
      </div>

      <div aria-live="polite" className="min-h-2">
        {status && (
          <p
            className={`mt-4 flex items-start justify-between gap-4 rounded-md px-3 py-2 text-sm ${
              status.kind === "error" ? "bg-danger-soft text-danger" : "bg-sheet"
            }`}
          >
            {status.message}
            {status.kind === "error" && (
              <button type="button" className="font-semibold underline" onClick={() => setStatus(null)}>
                Dismiss
              </button>
            )}
          </p>
        )}
      </div>

      <Section title="My documents" count={lists.owned.length}>
        {lists.owned.length === 0 ? (
          <Empty>
            You haven&apos;t created any documents yet. Start a new one, or import a file you already have.
          </Empty>
        ) : (
          <CardGrid documents={lists.owned} onAction={setAction} />
        )}
      </Section>

      <Section title="Shared with me" count={lists.shared.length}>
        {lists.shared.length === 0 ? (
          <Empty>Nothing yet. When someone shares a document with you, it shows up here.</Empty>
        ) : (
          <CardGrid documents={lists.shared} onAction={setAction} />
        )}
      </Section>

      {action?.kind === "rename" && <RenameDialog document={action.document} onDone={() => setAction(null)} />}
      {action?.kind === "delete" && <DeleteDialog document={action.document} onDone={() => setAction(null)} />}
      {action?.kind === "share" && (
        <ShareDialog
          documentId={action.document.id}
          title={action.document.title}
          isOwner={action.document.role === "owner"}
          onClose={() => setAction(null)}
          onChange={() => router.refresh()}
        />
      )}
    </main>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="mt-8" aria-label={title}>
      <h2 className="mb-4 flex items-baseline gap-2 text-base font-bold">
        {title}
        <span className="text-sm font-medium text-muted">{count}</span>
      </h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-rule px-5 py-8 text-sm text-muted">{children}</p>;
}

function CardGrid({ documents, onAction }: { documents: DocumentSummary[]; onAction: (action: Action) => void }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-5">
      {documents.map((document) => (
        <DocumentCard key={document.id} document={document} onAction={onAction} />
      ))}
    </ul>
  );
}

function DocumentCard({ document, onAction }: { document: DocumentSummary; onAction: (action: Action) => void }) {
  const ownerColor = personColor(document.owner.email);
  const isOwner = document.role === "owner";

  return (
    <li className="group relative">
      <Link
        href={`/documents/${document.id}`}
        className="block overflow-hidden rounded-lg bg-sheet shadow-sheet ring-1 ring-rule/60 transition-shadow hover:shadow-lg hover:ring-ink/25"
      >
        {/* A miniature of the page itself, edged in the owner's colour. */}
        <div
          className="relative h-36 overflow-hidden border-b border-rule bg-desk/70 px-4 pt-3.5"
          style={{ borderTop: `3px solid ${ownerColor}` }}
        >
          <div className="h-full rounded-t-[3px] bg-sheet px-4 pt-3 shadow-[0_1px_3px_rgb(24_33_46/0.08)] ring-1 ring-rule/50">
            <PagePreview excerpt={document.excerpt} />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-sheet/90" />
        </div>
        <div className="px-4 pt-3 pb-3.5">
          <h3 className="truncate pr-7 text-sm font-semibold">{document.title}</h3>
          <OpeningHint />
          <p className="mt-0.5 text-xs text-muted" suppressHydrationWarning>
            Edited {formatEdited(document.updatedAt)}
          </p>
          <div className="mt-2.5 flex items-center gap-2 text-xs">
            {isOwner ? (
              <>
                <span className="rounded-full bg-ink px-2 py-0.5 font-semibold text-white">Owner</span>
                <span className="text-muted">
                  {document.shareCount === 0 ? "Only you" : `Shared with ${document.shareCount}`}
                </span>
              </>
            ) : (
              <>
                <span className="rounded-full border border-ink/30 px-2 py-0.5 font-semibold">Shared</span>
                <span className="flex min-w-0 items-center gap-1.5 text-muted">
                  <Avatar person={document.owner} size="sm" />
                  <span className="truncate">
                    from {firstName(document.owner.name)}, {document.role === "viewer" ? "view only" : "can edit"}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>
      </Link>
      <CardMenu document={document} onAction={onAction} />
    </li>
  );
}

/** Draws the excerpt like a tiny page: headings bold, list items with bullets. */
function PagePreview({ excerpt }: { excerpt: string }) {
  if (!excerpt) return <p className="font-serif text-[0.6875rem] text-muted italic">Empty document</p>;
  return (
    <div aria-hidden className="space-y-1 font-serif text-[0.6875rem] leading-[1.5] text-ink/75">
      {excerpt.split("\n").map((line, index) =>
        line.startsWith("# ") ? (
          <p key={index} className={`font-sans font-bold text-ink ${index === 0 ? "text-[0.8125rem]" : "pt-0.5"}`}>
            {line.slice(2)}
          </p>
        ) : line.startsWith("• ") ? (
          <p key={index} className="relative pl-3 before:absolute before:left-0.5 before:content-['•']">
            {line.slice(2)}
          </p>
        ) : (
          <p key={index}>{line}</p>
        ),
      )}
    </div>
  );
}

/** Shown on the card while its document is loading, since opening one is a full server round trip. */
function OpeningHint() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className="absolute top-3 right-3 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">
      Opening…
    </span>
  ) : null;
}

function CardMenu({ document, onAction }: { document: DocumentSummary; onAction: (action: Action) => void }) {
  const isOwner = document.role === "owner";
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !container.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const items: { kind: NonNullable<Action>["kind"]; label: string }[] = [
    ...(document.role !== "viewer" ? [{ kind: "rename" as const, label: "Rename" }] : []),
    { kind: "share", label: isOwner ? "Share" : "See who has access" },
    ...(isOwner ? [{ kind: "delete" as const, label: "Delete" }] : []),
  ];

  return (
    <div ref={container} className="absolute top-[9.75rem] right-2">
      <button
        type="button"
        aria-label={`Actions for ${document.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="rounded-md p-1 text-muted hover:bg-ink/5 hover:text-ink"
      >
        <MoreHorizontal className="size-5" />
      </button>
      {open && (
        <ul role="menu" className="absolute right-0 z-10 mt-1 w-48 rounded-lg bg-sheet py-1 shadow-xl ring-1 ring-rule">
          {items.map((item) => (
            <li key={item.kind} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onAction({ kind: item.kind, document });
                }}
                className={`block w-full px-3 py-2 text-left text-sm hover:bg-faint ${item.kind === "delete" ? "text-danger" : ""}`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RenameDialog({ document, onDone }: { document: DocumentSummary; onDone: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState(document.title);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await api(`/api/documents/${document.id}`, { method: "PATCH", json: { title } });
      router.refresh();
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Couldn't rename the document.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onClose={onDone} title="Rename document">
      <form onSubmit={onSubmit}>
        <label htmlFor="rename-title" className="sr-only">
          Title
        </label>
        <input
          id="rename-title"
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(event) => setTitle(event.target.value)}
          className="h-10 w-full rounded-md border border-rule px-3 text-sm"
          autoFocus
        />
        {error && <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={onDone}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={pending || !title.trim()}>
            {pending ? "Saving…" : "Save name"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteDialog({ document, onDone }: { document: DocumentSummary; onDone: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    try {
      await api(`/api/documents/${document.id}`, { method: "DELETE" });
      router.refresh();
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Couldn't delete the document.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onClose={onDone} title="Delete document?">
      <p className="text-sm">
        <strong>{document.title}</strong> will be deleted for you and everyone it&apos;s shared with. This
        can&apos;t be undone.
      </p>
      {error && <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button variant="danger" onClick={remove} disabled={pending}>
          {pending ? "Deleting…" : "Delete document"}
        </Button>
      </div>
    </Dialog>
  );
}
