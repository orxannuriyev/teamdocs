"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiRequestError } from "@/lib/api-client";
import { firstName } from "@/lib/people";
import type { Person, ShareList } from "@/lib/types";
import { Avatar } from "./avatar";
import { Button } from "./button";
import { Dialog } from "./dialog";

/**
 * Who has access to a document. Everyone with access can see the list; only the owner can
 * change it (the server enforces this too). Mount it only while open, so each opening starts fresh.
 */
export function ShareDialog({
  documentId,
  title,
  isOwner,
  onClose,
  onChange,
}: {
  documentId: string;
  title: string;
  isOwner: boolean;
  onClose: () => void;
  onChange?: () => void;
}) {
  const [shares, setShares] = useState<ShareList | null>(null);
  const [everyone, setEveryone] = useState<Person[]>([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(
    () =>
      loadAccess(documentId, isOwner).then(
        ({ shares, users }) => {
          setShares(shares);
          setEveryone(users);
        },
        (caught) => setError(caught instanceof ApiRequestError ? caught.message : "Couldn't load who has access."),
      ),
    [documentId, isOwner],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  async function share(address: string) {
    setBusy(address);
    setError(null);
    setNotice(null);
    try {
      const { person } = await api<{ person: Person }>(`/api/documents/${documentId}/shares`, {
        method: "POST",
        json: { email: address },
      });
      setEmail("");
      setNotice(`${person.name} can now open and edit this document.`);
      await reload();
      onChange?.();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Couldn't share the document.");
    } finally {
      setBusy(null);
    }
  }

  async function unshare(person: Person) {
    setBusy(person.id);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/documents/${documentId}/shares/${person.id}`, { method: "DELETE" });
      setNotice(`${person.name} no longer has access.`);
      await reload();
      onChange?.();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Couldn't remove access.");
    } finally {
      setBusy(null);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (email.trim()) void share(email.trim());
  }

  const withAccess = new Set(shares?.people.map((person) => person.id));
  const suggestions = everyone.filter((person) => !withAccess.has(person.id));

  return (
    <Dialog open onClose={onClose} title={`Share “${title}”`}>
      {isOwner && (
        <form onSubmit={onSubmit} className="mb-5">
          <label htmlFor="share-email" className="mb-1.5 block text-sm font-semibold">
            Add people by email
          </label>
          <div className="flex gap-2">
            <input
              id="share-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.com"
              className="h-9 min-w-0 flex-1 rounded-md border border-rule px-3 text-sm"
            />
            <Button type="submit" variant="primary" disabled={!email.trim() || busy !== null}>
              Share
            </Button>
          </div>
        </form>
      )}

      <div aria-live="polite">
        {error && <p className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        {notice && <p className="mb-4 rounded-md bg-faint px-3 py-2 text-sm">{notice}</p>}
      </div>

      <h3 className="mb-2 text-sm font-semibold">People with access</h3>
      {!shares ? (
        <p className="py-3 text-sm text-muted">{error ? "" : "Loading…"}</p>
      ) : (
        <ul className="divide-y divide-rule">
          <PersonRow person={shares.owner} detail="Owner" />
          {shares.people.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              detail="Can edit"
              action={
                isOwner && (
                  <Button variant="ghost" className="h-8 px-2.5 !text-danger" disabled={busy !== null} onClick={() => unshare(person)}>
                    {busy === person.id ? "Removing…" : "Remove"}
                  </Button>
                )
              }
            />
          ))}
        </ul>
      )}

      {isOwner && suggestions.length > 0 && (
        <>
          <h3 className="mt-5 mb-2 text-sm font-semibold">Others on your team</h3>
          <ul className="divide-y divide-rule">
            {suggestions.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                action={
                  <Button className="h-8 px-2.5" disabled={busy !== null} onClick={() => share(person.email)}>
                    {busy === person.email ? "Sharing…" : "Share"}
                  </Button>
                }
              />
            ))}
          </ul>
        </>
      )}

      {!isOwner && shares && (
        <p className="mt-4 text-sm text-muted">Only {firstName(shares.owner.name)} can change who has access.</p>
      )}
    </Dialog>
  );
}

async function loadAccess(documentId: string, isOwner: boolean) {
  const [shares, users] = await Promise.all([
    api<ShareList>(`/api/documents/${documentId}/shares`),
    isOwner ? api<{ users: Person[] }>("/api/users") : Promise.resolve({ users: [] }),
  ]);
  return { shares, users: users.users };
}

function PersonRow({ person, detail, action }: { person: Person; detail?: string; action?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar person={person} />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-semibold">{person.name}</div>
        <div className="truncate text-xs text-muted">{person.email}</div>
      </div>
      {detail && <span className="text-xs text-muted">{detail}</span>}
      {action}
    </li>
  );
}
