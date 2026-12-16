const TABS = [
  { href: "/espacos", label: "Espaços" },
  { href: "/espacos/atividade", label: "Atividade" },
  { href: "/espacos/casal", label: "Casal" },
  { href: "/espacos/familia/kids", label: "Responsáveis" },
] as const;

/** As partes de "Compartilhar" (abas do Aurevo-Lab), no alto de Espaços, Atividade, Casal e Responsáveis. */
export function SpaceTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Espaços compartilhados" className="mb-4 flex flex-wrap gap-1.5">
      {TABS.map((tab) => (
        // Navegação completa: sem rede, o service worker entrega a tela guardada.
        <a key={tab.href} href={tab.href} aria-current={tab.href === current ? "page" : undefined} className="chip">
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
