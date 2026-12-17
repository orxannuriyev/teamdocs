"use client";

import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import { AlertTriangle, ArrowLeft, Check, CloudOff, Eye, Loader2, Share2 } from "lucide-react";
import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { ShareDialog } from "@/components/share-dialog";
import { api, ApiRequestError } from "@/lib/api-client";
import { documentExtensions } from "@/lib/editor-extensions";
import { MAX_TITLE_LENGTH } from "@/lib/limits";
import { firstName } from "@/lib/people";
import type { DocumentDetail } from "@/lib/types";
import { Toolbar } from "./toolbar";
import { useAutosave, type SaveState } from "./use-autosave";

export function DocumentEditor({ document }: { document: DocumentDetail }) {
  const { state, schedule, retry, overwrite, reset } = useAutosave(document.id, document.version);
  const [sharing, setSharing] = useState(false);
  const [resolving, setResolving] = useState(false);
  const isOwner = document.role === "owner";
  const canEdit = document.role !== "viewer";

  const editor = useEditor({
    extensions: [...documentExtensions, Placeholder.configure({ placeholder: canEdit ? "Start writing…" : "" })],
    content: document.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "ProseMirror", "aria-label": "Document text" },
    },
    // Viewers can't edit, but plugins can still change the document; never try to save that.
    onUpdate: ({ editor }) => canEdit && schedule(editor.getJSON()),
  });

  async function loadLatest() {
    if (!editor) return;
    setResolving(true);
    try {
      const latest = await api<{ document: DocumentDetail }>(`/api/documents/${document.id}`);
      editor.commands.setContent(latest.document.content, { emitUpdate: false });
      reset(latest.document.version);
    } finally {
      setResolving(false);
    }
  }

  async function keepMine() {
    if (!editor) return;
    setResolving(true);
    try {
      await overwrite(editor.getJSON());
    } finally {
      setResolving(false);
    }
  }

  return (
    <>
      <div className="sticky top-14 z-10 border-b border-rule bg-desk/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5">
          <Link
            href="/documents"
            aria-label="Back to documents"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-muted hover:bg-ink/5 hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden />
            <span className="hidden sm:inline">Documents</span>
          </Link>
          <TitleField documentId={document.id} initialTitle={document.title} readOnly={!canEdit} />
          {canEdit ? (
            <SaveIndicator state={state} onRetry={() => void retry()} />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-muted">
              <Eye className="size-4" aria-hidden /> <span className="hidden sm:inline">View only</span>
            </span>
          )}
          <Button onClick={() => setSharing(true)} className="shrink-0 px-2.5 sm:px-3.5" aria-label={isOwner ? "Share" : "See who has access"}>
            <Share2 className="size-4" aria-hidden />
            <span className="hidden sm:inline">{isOwner ? "Share" : "Access"}</span>
          </Button>
        </div>
        {canEdit && (
          <div className="mx-auto max-w-6xl px-3 pb-2 sm:px-6 sm:pb-2.5">{editor && <Toolbar editor={editor} />}</div>
        )}
      </div>

      <main className="flex-1 px-2 py-4 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-[52rem] space-y-3">
          {!isOwner && (
            <p className="flex items-center gap-2.5 rounded-lg bg-sheet/70 px-4 py-2.5 text-sm">
              <Avatar person={document.owner} size="sm" />
              <span>
                <strong>{document.owner.name}</strong> shared this with you.{" "}
                {canEdit
                  ? `You can edit it; only ${firstName(document.owner.name)} can share or delete it.`
                  : `You can read it but not edit it. Ask ${firstName(document.owner.name)} if you need to make changes.`}
              </span>
            </p>
          )}
          {state.status === "conflict" && (
            <Banner tone="warning">
              <p>
                <strong>Someone else saved changes to this document</strong> while you were editing. Your latest edits
                aren&apos;t saved yet.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="primary" onClick={keepMine} disabled={resolving}>
                  Keep my version
                </Button>
                <Button onClick={loadLatest} disabled={resolving}>
                  Load their version (discards my edits)
                </Button>
              </div>
            </Banner>
          )}
          {state.status === "blocked" && (
            <Banner tone="danger">
              <p>{state.message}</p>
            </Banner>
          )}

          <article className="doc-body min-h-[70vh] rounded-sm bg-sheet px-5 py-8 shadow-sheet sm:px-16 sm:py-16">
            {editor ? <EditorContent editor={editor} /> : <EditorSkeleton />}
          </article>
        </div>
      </main>

      {sharing && (
        <ShareDialog
          onClose={() => setSharing(false)}
          documentId={document.id}
          title={document.title}
          isOwner={isOwner}
        />
      )}
    </>
  );
}

function TitleField({
  documentId,
  initialTitle,
  readOnly,
}: {
  documentId: string;
  initialTitle: string;
  readOnly: boolean;
}) {
  const [saved, setSaved] = useState(initialTitle);
  const [title, setTitle] = useState(initialTitle);
  const [error, setError] = useState<string | null>(null);

  async function commit() {
    const next = title.trim();
    if (!next) return setTitle(saved); // An empty title isn't allowed; put the old one back.
    if (next === saved) return;
    setError(null);
    try {
      await api(`/api/documents/${documentId}`, { method: "PATCH", json: { title: next } });
      setSaved(next);
      setTitle(next);
      window.document.title = `${next} · Teamdocs`;
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Couldn't rename the document.");
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key === "Escape") {
      setTitle(saved);
      requestAnimationFrame(() => (event.target as HTMLInputElement).blur());
    }
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <label htmlFor="document-title" className="sr-only">
        Document title
      </label>
      <input
        id="document-title"
        value={title}
        readOnly={readOnly}
        maxLength={MAX_TITLE_LENGTH}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={readOnly ? undefined : commit}
        onKeyDown={onKeyDown}
        className={`h-9 min-w-0 flex-1 truncate rounded-md bg-transparent px-2 text-lg font-bold tracking-tight ${
          readOnly ? "" : "hover:bg-ink/5 focus:bg-sheet"
        }`}
      />
      {error && (
        <span role="alert" className="text-sm text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const base = "inline-flex items-center gap-1.5 text-sm whitespace-nowrap";
  return (
    <span role="status" className={`${base} ${state.status === "error" ? "text-danger" : "text-muted"}`}>
      {state.status === "saved" && (
        <>
          <Check className="size-4" aria-hidden /> Saved
        </>
      )}
      {state.status === "unsaved" && (
        <>
          <span className="hidden sm:inline">Unsaved changes</span>
          <span className="sm:hidden">Edited</span>
        </>
      )}
      {state.status === "saving" && (
        <>
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> Saving…
        </>
      )}
      {state.status === "error" && (
        <>
          <CloudOff className="size-4" aria-hidden />
          {state.retrying ? `${state.message} Retrying…` : state.message}
          {state.retrying && (
            <button type="button" onClick={onRetry} className="font-semibold underline">
              Retry now
            </button>
          )}
        </>
      )}
      {(state.status === "conflict" || state.status === "blocked") && (
        <>
          <AlertTriangle className="size-4" aria-hidden /> Not saved
        </>
      )}
    </span>
  );
}

function Banner({ tone, children }: { tone: "warning" | "danger"; children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className={`rounded-lg px-4 py-3 text-sm ${tone === "warning" ? "bg-note ring-1 ring-amber-300" : "bg-danger-soft text-danger"}`}
    >
      {children}
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div aria-label="Loading document" className="space-y-4">
      {[92, 100, 84, 96, 60].map((width) => (
        <div key={width} className="h-4 animate-pulse rounded bg-faint motion-reduce:animate-none" style={{ width: `${width}%` }} />
      ))}
    </div>
  );
}
