import Link from "next/link";

export function Logo() {
  return (
    <Link href="/documents" className="flex items-center gap-2 rounded-md text-[0.95rem] font-bold tracking-tight">
      <svg viewBox="0 0 20 24" className="h-6 w-5" aria-hidden>
        <path d="M2 1h11l5 5v17H2z" fill="#fff" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M13 1v5h5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M5.5 11h9M5.5 14.5h9M5.5 18h5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      Teamdocs
    </Link>
  );
}
