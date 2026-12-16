const TABS = [
  { href: "/listas", label: "Listas" },
  { href: "/listas/compartilhar", label: "Compartilhar lista" },
] as const;

/** As duas telas de listas (abas do Aurevo-Lab). */
export function ListTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Listas" className="mb-4 flex flex-wrap gap-1.5">
      {TABS.map((tab) => (
        // Navegação completa: sem rede, o service worker entrega a tela guardada.
        <a key={tab.href} href={tab.href} aria-current={tab.href === current ? "page" : undefined} className="chip">
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
