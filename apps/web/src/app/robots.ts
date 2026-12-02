import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Só a apresentação e o cadastro são públicos; o resto é de quem está conectado. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/$", "/cadastrar", "/o-que-faz", "/para-quem-e", "/planos", "/perguntas"], disallow: ["/"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
