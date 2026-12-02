import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Newsreader } from "next/font/google";
import { APPEARANCE_SCRIPT } from "@/lib/appearance";
import { SITE, SOCIAL_IMAGE } from "@/lib/site";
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

const TITLE = `${SITE.name}: ${SITE.tagline.replace(/\.$/, "")}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: TITLE, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [...SITE.keywords],
  authors: [{ name: SITE.name }],
  creator: SITE.name,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: SITE.name,
    title: TITLE,
    description: SITE.description,
    url: "/",
    images: [SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: SITE.description,
    images: [{ url: SOCIAL_IMAGE.url, alt: SOCIAL_IMAGE.alt }],
  },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
};

// Uma cor só: o script do tema a troca para a do tema escolhido, que pode não ser a do aparelho.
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
