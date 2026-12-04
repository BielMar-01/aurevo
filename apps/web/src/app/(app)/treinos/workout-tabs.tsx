const TABS = [
  { href: "/treinos/treinar", label: "Treinar" },
  { href: "/treinos", label: "Fichas" },
  { href: "/treinos/programa", label: "Programa" },
  { href: "/treinos/exercicios", label: "Exercícios" },
  { href: "/treinos/evolucao", label: "Evolução" },
] as const;

/** As partes da tela Treinos. */
export function WorkoutTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav
      aria-label="Partes de Treinos"
      className="mb-4 grid grid-cols-5 gap-1 rounded-full bg-surface-300 p-1"
    >
      {TABS.map((tab) => (
        // Navegação completa: sem rede, o service worker entrega a tela de treinar.
        <a
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === current ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center rounded-full text-[0.8125rem] font-semibold sm:text-[0.9375rem] ${tab.href === current ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
