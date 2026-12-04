import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";

import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Sincro", template: "%s · Sincro" },
  description: "Gestão de atendimentos e finanças para psicólogas.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Sincro", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ece8e6",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Ler o nonce torna todas as páginas dinâmicas, requisito da CSP com nonce:
  // o Next.js aplica esse nonce aos próprios scripts automaticamente.
  await headers();
  return (
    <html lang="pt-BR" className={jakarta.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
