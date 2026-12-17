import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { buttonClass } from "@/components/button";
import { Logo } from "@/components/logo";

/** Full-page "nothing here" state: a blank, locked sheet, an explanation and a way back. */
export function MissingPage({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main className="grid flex-1 place-items-center px-4 pb-24">
        <div className="max-w-sm text-center">
          <div
            aria-hidden
            className="relative mx-auto mb-8 h-36 w-28 -rotate-3 rounded-[3px] bg-sheet px-4 pt-5 shadow-sheet ring-1 ring-rule/60"
          >
            {[90, 70, 82, 55].map((width, index) => (
              <div key={index} className="mb-2.5 h-1.5 rounded-full bg-rule" style={{ width: `${width}%` }} />
            ))}
            <span className="absolute -right-3 -bottom-3 grid size-10 place-items-center rounded-full bg-ink text-white shadow-sheet">
              <LockKeyhole className="size-4.5" />
            </span>
          </div>
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-balance text-muted">{message}</p>
          <Link href="/documents" className={buttonClass("primary", "mt-6")}>
            Back to documents
          </Link>
        </div>
      </main>
    </div>
  );
}
