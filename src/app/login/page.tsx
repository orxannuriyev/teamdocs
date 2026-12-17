import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/demo-accounts";
import { getCurrentUser } from "@/server/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/documents");

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2.5">
          <svg viewBox="0 0 20 24" className="h-8 w-7" aria-hidden>
            <path d="M2 1h11l5 5v17H2z" fill="#fff" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M13 1v5h5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M5.5 11h9M5.5 14.5h9M5.5 18h5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Teamdocs</h1>
            <p className="text-sm text-muted">Write, import and share documents with your team.</p>
          </div>
        </div>
        <LoginForm demoUsers={DEMO_USERS} demoPassword={DEMO_PASSWORD} />
      </div>
    </main>
  );
}
