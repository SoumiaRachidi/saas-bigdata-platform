import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "SaaS Big Data" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header>
          <strong>SaaS Big Data</strong>
          <nav>
            <Link href="/">Commandes</Link>
            <Link href="/acces">Accès</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
