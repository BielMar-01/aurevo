import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aurevo",
    short_name: "Aurevo",
    description: "Sua vida com mais clareza.",
    lang: "pt-BR",
    start_url: "/hoje",
    display: "standalone",
    background_color: "#f3eee2",
    theme_color: "#f3eee2",
    icons: [
      { src: "/icons/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/app-icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/app-icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
