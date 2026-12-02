const TABS = [
  { href: "/tarefas", label: "Tarefas" },
  { href: "/listas", label: "Listas" },
  { href: "/agenda", label: "Agenda" },
] as const;

/** As duas partes da tela Tarefas. */
export function TaskTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav
      aria-label="Tarefas, listas e agenda"
      className="mx-auto mb-4 grid max-w-2xl grid-cols-3 gap-1 rounded-full bg-surface-300 p-1"
    >
      {TABS.map((tab) => (
        // Navegação completa: sem rede, o service worker entrega a tela guardada.
        <a
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === current ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center rounded-full font-semibold ${tab.href === current ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
