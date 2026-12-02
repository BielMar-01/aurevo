import type { MetadataRoute } from "next";
import { PUBLIC_PATHS } from "@/lib/marketing";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    url: path === "/" ? SITE.url : `${SITE.url}${path}`,
    changeFrequency: path === "/cadastrar" ? "yearly" : "monthly",
    priority: path === "/" ? 1 : path === "/cadastrar" ? 0.6 : 0.8,
  }));
}
