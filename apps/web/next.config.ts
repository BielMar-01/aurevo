import type { NextConfig } from "next";

/**
 * Política de conteúdo: a página só carrega o que é dela. Os scripts em linha são os do próprio
 * Next.js (sem eles a página não abre); o que a política barra é carregar script, imagem ou dados
 * de outro site, embutir a página em outra e mandar formulários para fora.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  transpilePackages: ["@aurevo/core"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        // O navegador sempre confere se há versão nova do service worker.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
      {
        // O aplicativo Android: baixa como arquivo, e o navegador sempre confere se há versão nova.
        source: "/aurevo.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="aurevo.apk"' },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        // Liga o aplicativo Android ao site: sem isto ele abriria com a barra de endereço.
        source: "/.well-known/assetlinks.json",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // As telas passam pelo proxy, que dá a cada pedido a política com número de uso único. Esta é a
        // única página fora dele (service worker e telas estáticas), por isso mantém a política fixa.
        source: "/offline",
        headers: process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: CSP }] : [],
      },
      {
        // O endereço é uma senha: não sai no cabeçalho de quem clicar num link da página.
        source: "/l/:token",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
