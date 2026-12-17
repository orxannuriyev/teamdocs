"use client";

import type { JSONContent } from "@tiptap/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiRequestError } from "@/lib/api-client";

export type SaveState =
  | { status: "saved" }
  | { status: "unsaved" }
  | { status: "saving" }
  | { status: "error"; message: string; retrying: boolean }
  | { status: "conflict" }
  /** Saving can't continue: the session ended or access was removed. */
  | { status: "blocked"; message: string };

const DEBOUNCE_MS = 800;
const RETRY_MS = 4000;

type SaveResponse = { document: { version: number; updatedAt: string } };

/** What a failed save means for the user, and whether saving should stop until they act. */
function failureState(caught: unknown): { state: SaveState; halt: boolean } {
  const error = caught instanceof ApiRequestError ? caught : null;
  if (error?.status === 409) return { state: { status: "conflict" }, halt: true };
  if (error?.status === 401) {
    const message = "You've been signed out, so changes aren't being saved. Copy anything you need, then sign in again.";
    return { state: { status: "blocked", message }, halt: true };
  }
  if (error?.status === 404) {
    const message = "You no longer have access to this document, so changes aren't being saved.";
    return { state: { status: "blocked", message }, halt: true };
  }
  if (error && error.status >= 400 && error.status < 500) {
    // The content itself was refused (too large, invalid). Retrying the same content won't help;
    // the next edit tries again.
    return { state: { status: "error", message: error.message, retrying: false }, halt: false };
  }
  return { state: { status: "error", message: error?.message ?? "Couldn't save.", retrying: true }, halt: false };
}

/**
 * Saves editor content shortly after typing stops. One save runs at a time; edits made while it
 * runs are saved straight after. Each save carries the version it's based on, so the server can
 * refuse it if someone else saved first (409), and the user decides what to keep.
 */
export function useAutosave(documentId: string, initialVersion: number) {
  const [state, setState] = useState<SaveState>({ status: "saved" });
  const version = useRef(initialVersion);
  const pending = useRef<JSONContent | null>(null);
  const inFlight = useRef(false);
  const halted = useRef(false); // Set by a conflict, sign-out or lost access.
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current) return; // The running save picks up newer content when it finishes.
    inFlight.current = true;
    try {
      while (pending.current && !halted.current) {
        const content = pending.current;
        pending.current = null;
        setState({ status: "saving" });
        try {
          const { document } = await api<SaveResponse>(`/api/documents/${documentId}/content`, {
            method: "PUT",
            json: { content, baseVersion: version.current },
          });
          version.current = document.version;
        } catch (caught) {
          pending.current ??= content; // Keep the newest unsaved content.
          const { state, halt } = failureState(caught);
          halted.current = halt;
          setState(state);
          return;
        }
      }
      if (!halted.current) setState({ status: "saved" });
    } finally {
      inFlight.current = false;
    }
  }, [documentId]);

  const schedule = useCallback(
    (content: JSONContent) => {
      pending.current = content;
      if (halted.current) return;
      setState((current) => (current.status === "error" ? current : { status: "unsaved" }));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush],
  );

  // Network and server errors are retried on their own.
  const shouldRetry = state.status === "error" && state.retrying;
  useEffect(() => {
    if (!shouldRetry) return;
    const retry = setTimeout(() => void flush(), RETRY_MS);
    return () => clearTimeout(retry);
  }, [shouldRetry, flush]);

  /** After a conflict: save this content over the other person's version. */
  const overwrite = useCallback(
    async (content: JSONContent) => {
      const { document } = await api<{ document: { version: number } }>(`/api/documents/${documentId}`);
      version.current = document.version;
      pending.current = content;
      halted.current = false;
      await flush();
    },
    [documentId, flush],
  );

  /** After a conflict: drop local changes and continue from the version the server has. */
  const reset = useCallback((serverVersion: number) => {
    version.current = serverVersion;
    pending.current = null;
    halted.current = false;
    setState({ status: "saved" });
  }, []);

  // Save straight away when the tab is hidden or the editor is closed (e.g. navigating back).
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && void flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
  }, [flush]);

  // Warn before closing the tab with unsaved changes.
  const hasUnsaved = state.status !== "saved";
  useEffect(() => {
    if (!hasUnsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsaved]);

  return { state, schedule, retry: flush, overwrite, reset };
}
