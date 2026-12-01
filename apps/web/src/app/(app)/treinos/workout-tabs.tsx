import Link from "next/link";

const TABS = [
  { href: "/treinos", label: "Fichas" },
  { href: "/treinos/exercicios", label: "Exercícios" },
] as const;

/** As duas partes da tela Treinos. */
export function WorkoutTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav
      aria-label="Fichas e exercícios"
      className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-surface-300 p-1"
    >
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === current ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center rounded-full font-semibold ${tab.href === current ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
