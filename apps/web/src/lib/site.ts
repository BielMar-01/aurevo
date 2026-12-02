/** O que o site diz de si mesmo: título, descrição e endereço, usados nos metadados. */
export const SITE = {
  name: "Aurevo",
  tagline: "Sua vida com mais clareza.",
  description:
    "Tarefas, hábitos, dinheiro, treinos e agenda num só lugar, para você e para quem vive com você. Funciona sem internet.",
  /** Endereço público, sem barra no fim. Em outro domínio, defina NEXT_PUBLIC_SITE_URL. */
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://aurevo-one-pied.vercel.app")
  ).replace(/\/$/, ""),
  keywords: [
    "organização pessoal",
    "tarefas",
    "hábitos",
    "controle financeiro",
    "dinheiro livre",
    "treinos",
    "agenda",
    "lista de compras",
    "finanças do casal",
  ],
} as const;

export const SOCIAL_IMAGE = {
  url: "/og-aurevo.png",
  width: 1200,
  height: 630,
  alt: "Aurevo: sua vida com mais clareza. Tarefas, hábitos, dinheiro, treinos e agenda.",
} as const;
