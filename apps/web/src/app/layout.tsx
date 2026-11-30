import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Newsreader } from "next/font/google";
import { APPEARANCE_SCRIPT } from "@/lib/appearance";
import "./globals.css";

const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
});
const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
});

export const metadata: Metadata = {
  title: { default: "Aurevo", template: "%s · Aurevo" },
  description: "Sua vida com mais clareza.",
  appleWebApp: { capable: true, title: "Aurevo" },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#f3eee2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // O tema é aplicado pelo script antes do React: a diferença no <html> é esperada.
    <html lang="pt-BR" className={`${plex.variable} ${newsreader.variable}`} suppressHydrationWarning>
      <head>
        {/* Antes de desenhar, para a tela não piscar no tema errado. Vale também sem rede. */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
