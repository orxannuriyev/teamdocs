import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/demo-accounts";
import { Avatar } from "@/components/avatar";
import { firstName, personColor } from "@/lib/people";
import { getCurrentUser } from "@/server/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/documents");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[1fr_24rem] lg:gap-20">
        <section className="max-w-xl">
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-[2.5rem]">
            Your team&apos;s documents, written and shared in one place.
          </h1>
          <p className="mt-4 max-w-md text-base text-muted">
            Write in the browser, bring in Word and Markdown files, and decide who can read or edit each document.
          </p>
          <SheetStack />
        </section>
        <div className="w-full">
          <LoginForm demoUsers={DEMO_USERS} demoPassword={DEMO_PASSWORD} />
        </div>
      </main>
    </div>
  );
}

/** Three pages, one per demo teammate, edged in their colour: the product in a picture. */
function SheetStack() {
  const sheets = [
    { user: DEMO_USERS[1], title: "Weekly ops review", rotate: "-rotate-6", offset: "left-0 top-10", lines: [92, 70, 84, 55] },
    { user: DEMO_USERS[2], title: "Office move checklist", rotate: "rotate-3", offset: "left-64 top-14", lines: [80, 64, 88] },
    { user: DEMO_USERS[0], title: "Customer portal launch plan", rotate: "-rotate-1", offset: "left-32 top-0", lines: [95, 78, 90, 60, 72] },
  ];
  return (
    <div aria-hidden className="relative mt-12 hidden h-64 lg:block">
      {sheets.map(({ user, title, rotate, offset, lines }) => (
        <div
          key={title}
          className={`absolute ${offset} ${rotate} w-60 rounded-[3px] bg-sheet px-5 pt-4 pb-6 shadow-sheet ring-1 ring-rule/60`}
          style={{ borderTop: `3px solid ${personColor(user.email)}` }}
        >
          <div className="mb-3 text-[0.8125rem] font-bold">{title}</div>
          {lines.map((width, index) => (
            <div key={index} className="mb-2 h-1.5 rounded-full bg-rule" style={{ width: `${width}%` }} />
          ))}
          <div className="mt-4 flex items-center gap-1.5 text-[0.6875rem] text-muted">
            <Avatar person={user} size="sm" />
            {firstName(user.name)}
          </div>
        </div>
      ))}
    </div>
  );
}
