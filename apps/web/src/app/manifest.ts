import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/hoje",
    name: `${SITE.name}: ${SITE.tagline.replace(/\.$/, "")}`,
    short_name: SITE.name,
    description: SITE.description,
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/hoje",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f3eee2",
    theme_color: "#f3eee2",
    categories: ["productivity", "lifestyle", "finance", "health"],
    icons: [
      { src: "/icons/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Atalhos ao segurar o ícone: levam a telas que também abrem sem internet.
    shortcuts: [
      { name: "Hoje", short_name: "Hoje", url: "/hoje", icons: [{ src: "/icons/app-icon-192.png", sizes: "192x192" }] },
      { name: "Tarefas", short_name: "Tarefas", url: "/tarefas", icons: [{ src: "/icons/app-icon-192.png", sizes: "192x192" }] },
      { name: "Treinar", short_name: "Treinar", url: "/treinos/treinar", icons: [{ src: "/icons/app-icon-192.png", sizes: "192x192" }] },
      { name: "Buscar", short_name: "Buscar", url: "/busca", icons: [{ src: "/icons/app-icon-192.png", sizes: "192x192" }] },
    ],
  };
}
