"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiRequestError } from "@/lib/api-client";
import { firstName } from "@/lib/people";
import type { Person, ShareList, ShareRoleName } from "@/lib/types";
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
  const [newRole, setNewRole] = useState<ShareRoleName>("editor");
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

  /** Gives access, or changes the role of someone who already has it. */
  async function share(address: string, role: ShareRoleName) {
    setBusy(address);
    setError(null);
    setNotice(null);
    try {
      const { person } = await api<{ person: Person }>(`/api/documents/${documentId}/shares`, {
        method: "POST",
        json: { email: address, role },
      });
      setEmail("");
      setNotice(
        role === "editor"
          ? `${person.name} can now open and edit this document.`
          : `${person.name} can now open this document, but not edit it.`,
      );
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
    if (email.trim()) void share(email.trim(), newRole);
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
            <RoleSelect label="Access for new people" value={newRole} onChange={setNewRole} />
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
        !error && (
          <ul aria-label="Loading people with access" className="divide-y divide-rule">
            {[0, 1].map((row) => (
              <li key={row} className="flex items-center gap-3 py-2.5">
                <span className="size-8 animate-pulse rounded-full bg-faint motion-reduce:animate-none" />
                <span className="h-3.5 w-40 animate-pulse rounded bg-faint motion-reduce:animate-none" />
              </li>
            ))}
          </ul>
        )
      ) : (
        <ul className="divide-y divide-rule">
          <PersonRow person={shares.owner} detail="Owner" />
          {shares.people.map((person) =>
            isOwner ? (
              <PersonRow
                key={person.id}
                person={person}
                action={
                  <>
                    <RoleSelect
                      label={`Access for ${person.name}`}
                      value={person.role}
                      disabled={busy !== null}
                      onChange={(role) => void share(person.email, role)}
                    />
                    <Button
                      variant="ghost"
                      className="h-8 px-2.5 !text-danger"
                      disabled={busy !== null}
                      onClick={() => unshare(person)}
                    >
                      {busy === person.id ? "Removing…" : "Remove"}
                    </Button>
                  </>
                }
              />
            ) : (
              <PersonRow key={person.id} person={person} detail={ROLE_LABELS[person.role]} />
            ),
          )}
        </ul>
      )}

      {isOwner && suggestions.length > 0 && (
        <>
          <h3 className="mt-5 mb-2 text-sm font-semibold">
            Others on your team{" "}
            <span className="font-normal text-muted">(shared as “{ROLE_LABELS[newRole].toLowerCase()}”)</span>
          </h3>
          <ul className="divide-y divide-rule">
            {suggestions.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                action={
                  <Button className="h-8 px-2.5" disabled={busy !== null} onClick={() => share(person.email, newRole)}>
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

const ROLE_LABELS: Record<ShareRoleName, string> = { editor: "Can edit", viewer: "Can view" };

function RoleSelect({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: ShareRoleName;
  onChange: (role: ShareRoleName) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as ShareRoleName)}
      className="h-9 rounded-md border border-rule bg-sheet px-2 text-sm"
    >
      {Object.entries(ROLE_LABELS).map(([role, text]) => (
        <option key={role} value={role}>
          {text}
        </option>
      ))}
    </select>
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
