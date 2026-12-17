"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Person } from "@/lib/types";
import { Avatar } from "./avatar";

/** Shows who is signed in, with a sign-out button, so it's always clear which account is active. */
export function UserMenu({ user }: { user: Person }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2.5" title={`Signed in as ${user.email}`}>
        <Avatar person={user} />
        <div className="text-right leading-tight">
          <div className="text-sm font-semibold">
            <span className="sm:hidden">{user.name.split(" ")[0]}</span>
            <span className="hidden sm:inline">{user.name}</span>
          </div>
          <div className="hidden text-xs text-muted sm:block">{user.email}</div>
        </div>
      </div>
      <button
        type="button"
        onClick={signOut}
        disabled={signingOut}
        title="Sign out"
        className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-muted hover:bg-ink/5 hover:text-ink sm:px-2.5"
      >
        <LogOut className="size-4" aria-hidden />
        <span className="hidden sm:inline">{signingOut ? "Signing out…" : "Sign out"}</span>
        <span className="sr-only sm:hidden">Sign out</span>
      </button>
    </div>
  );
}
