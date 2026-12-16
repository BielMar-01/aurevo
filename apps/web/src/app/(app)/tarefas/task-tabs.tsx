const TABS = [
  { href: "/tarefas", label: "Tarefas" },
  { href: "/tarefas/rotinas", label: "Rotinas" },
  { href: "/agenda", label: "Agenda" },
  { href: "/listas", label: "Listas" },
  { href: "/foco", label: "Foco" },
  { href: "/resumo", label: "Resumo" },
  { href: "/resumo/revisao", label: "Revisão semanal" },
] as const;

/** As partes de "Meu dia" que andam juntas (abas do Aurevo-Lab), no alto de Tarefas, Agenda e Listas. */
export function TaskTabs({ current }: { current?: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Tarefas, listas e agenda" className="mb-4 flex flex-wrap gap-1.5">
      {TABS.map((tab) => (
        // Navegação completa: sem rede, o service worker entrega a tela guardada.
        <a key={tab.href} href={tab.href} aria-current={tab.href === current ? "page" : undefined} className="chip">
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
