const TABS = [
  { href: "/dinheiro", label: "Dinheiro" },
  { href: "/dinheiro/cartoes", label: "Cartões" },
  { href: "/dinheiro/lancamentos", label: "Lançamentos" },
  { href: "/dinheiro/planejamento", label: "Planejamento" },
  { href: "/dinheiro/fechamento", label: "Fechamento" },
  { href: "/dinheiro/importar", label: "Importar extrato" },
] as const;

/** As partes de "Finanças" (abas do Aurevo-Lab), no alto de cada tela, antes do título. */
export function MoneyTabs({ current }: { current?: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Dinheiro" className="mb-4 flex flex-wrap gap-1.5">
      {TABS.map((tab) => (
        // Navegação completa: sem rede, o service worker entrega a tela guardada.
        <a key={tab.href} href={tab.href} aria-current={tab.href === current ? "page" : undefined} className="chip">
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
