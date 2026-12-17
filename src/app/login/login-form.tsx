"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { api, ApiRequestError } from "@/lib/api-client";

type DemoUser = { name: string; email: string };

export function LoginForm({ demoUsers, demoPassword }: { demoUsers: DemoUser[]; demoPassword: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function signIn(credentials: { email: string; password: string }) {
    setPending(true);
    setError(null);
    try {
      await api("/api/auth/login", { method: "POST", json: credentials });
      router.replace("/documents");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Sign-in failed. Try again.");
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void signIn({ email, password });
  }

  return (
    <>
      <form onSubmit={onSubmit} className="rounded-xl bg-sheet p-6 shadow-sheet" noValidate>
        <h2 className="mb-5 text-lg font-bold">Sign in</h2>
        <label className="mb-1.5 block text-sm font-semibold" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mb-4 h-10 w-full rounded-md border border-rule px-3 text-sm"
        />
        <label className="mb-1.5 block text-sm font-semibold" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mb-4 h-10 w-full rounded-md border border-rule px-3 text-sm"
        />
        {error && (
          <p role="alert" className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" className="w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <section className="mt-6 px-1" aria-labelledby="demo-heading">
        <h2 id="demo-heading" className="text-sm font-semibold">
          Demo accounts
        </h2>
        <p className="mt-0.5 mb-3 text-sm text-muted">
          Each uses the password <code className="rounded bg-sheet px-1 py-0.5 text-ink">{demoPassword}</code>. Pick
          one to sign in.
        </p>
        <ul className="space-y-2">
          {demoUsers.map((user) => (
            <li key={user.email}>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setEmail(user.email);
                  setPassword(demoPassword);
                  void signIn({ email: user.email, password: demoPassword });
                }}
                className="flex w-full items-center gap-3 rounded-lg bg-sheet/70 px-3 py-2.5 text-left ring-1 ring-transparent transition-colors hover:bg-sheet hover:ring-rule"
              >
                <Avatar person={user} />
                <span className="leading-tight">
                  <span className="block text-sm font-semibold">{user.name}</span>
                  <span className="block text-xs text-muted">{user.email}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
