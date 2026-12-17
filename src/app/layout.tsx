import type { Metadata } from "next";
import { Hanken_Grotesk, Literata } from "next/font/google";
import "./globals.css";

const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin", "latin-ext"] });
const literata = Literata({ variable: "--font-literata", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Teamdocs", template: "%s · Teamdocs" },
  description: "Write, import and share documents with your team.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hanken.variable} ${literata.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
