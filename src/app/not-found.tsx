import Link from "next/link";
import { buttonClass } from "@/components/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-sm text-center">
        <h1 className="text-xl font-bold">Document not found</h1>
        <p className="mt-2 text-sm text-muted">
          It may have been deleted, or it hasn&apos;t been shared with the account you&apos;re signed in with.
        </p>
        <Link href="/documents" className={buttonClass("primary", "mt-6")}>
          Back to documents
        </Link>
      </div>
    </main>
  );
}
