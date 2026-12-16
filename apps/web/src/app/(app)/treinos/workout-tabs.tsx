const TABS = [
  { href: "/treinos/treinar", label: "Treinar" },
  { href: "/treinos", label: "Fichas" },
  { href: "/treinos/programa", label: "Programa" },
  { href: "/treinos/exercicios", label: "Exercícios" },
  { href: "/treinos/evolucao", label: "Evolução" },
] as const;

/** As partes de Treinos (abas do Aurevo-Lab), no alto da tela, antes do título. */
export function WorkoutTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Partes de Treinos" className="mb-4 flex flex-wrap gap-1.5">
      {TABS.map((tab) => (
        // Navegação completa: sem rede, o service worker entrega a tela de treinar.
        <a key={tab.href} href={tab.href} aria-current={tab.href === current ? "page" : undefined} className="chip">
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
