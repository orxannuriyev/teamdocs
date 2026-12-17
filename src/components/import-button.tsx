"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, ApiRequestError } from "@/lib/api-client";
import { IMPORT_EXTENSIONS, IMPORT_HINT, MAX_UPLOAD_BYTES, SUPPORTED_FILES } from "@/lib/limits";
import type { ImportResult } from "@/lib/types";
import { Button } from "./button";
import { Dialog } from "./dialog";

export type ImportStatus = { kind: "busy" | "error"; message: string } | null;

/** Picks a file, checks it here for a fast answer, then lets the server convert and check it again. */
export function ImportButton({ onStatus }: { onStatus: (status: ImportStatus) => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  async function importFile(file: File) {
    const supported = IMPORT_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension));
    if (!supported) {
      onStatus({ kind: "error", message: `${file.name} can't be imported. You can import ${SUPPORTED_FILES} files.` });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      const size = (file.size / 1024 / 1024).toFixed(1);
      onStatus({ kind: "error", message: `${file.name} is ${size} MB. The limit is 2 MB.` });
      return;
    }

    setBusy(true);
    onStatus({ kind: "busy", message: `Importing ${file.name}…` });
    try {
      const form = new FormData();
      form.set("file", file);
      const imported = await api<ImportResult>("/api/documents/import", { method: "POST", body: form });
      onStatus(null);
      if (imported.notes.length > 0) setResult(imported);
      else router.push(`/documents/${imported.document.id}`);
    } catch (caught) {
      const message = caught instanceof ApiRequestError ? caught.message : "The import failed. Try again.";
      onStatus({ kind: "error", message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={IMPORT_EXTENSIONS.join(",")}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // Choosing the same file again should still trigger an import.
          if (file) void importFile(file);
        }}
      />
      <Button onClick={() => input.current?.click()} disabled={busy} title={IMPORT_HINT}>
        <Upload className="size-4" aria-hidden />
        {busy ? "Importing…" : "Import file"}
      </Button>

      <Dialog open={result !== null} onClose={() => setResult(null)} title="Imported, with a few changes">
        {result && (
          <>
            <p className="text-sm">
              <strong>{result.document.title}</strong> is ready to edit. Some parts of the file couldn&apos;t be
              carried over:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              {result.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                onClick={() => {
                  setResult(null);
                  router.refresh();
                }}
              >
                Close
              </Button>
              <Button variant="primary" onClick={() => router.push(`/documents/${result.document.id}`)}>
                Open document
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
