import type { ReactNode } from "react";
import type { Person } from "@/lib/types";
import { Logo } from "./logo";
import { UserMenu } from "./user-menu";

export function AppHeader({ user, children }: { user: Person; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-desk/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <div className="flex min-w-0 flex-1 items-center">{children}</div>
        <UserMenu user={user} />
      </div>
    </header>
  );
}
