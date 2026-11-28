"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/dinheiro", label: "Resumo" },
  { href: "/dinheiro/lancamentos", label: "Lançamentos" },
  { href: "/dinheiro/planejamento", label: "Planejamento" },
  { href: "/dinheiro/fechamento", label: "Fechamento" },
];

export function MoneyTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dinheiro" className="mb-4 grid grid-cols-2 gap-1 rounded-3xl bg-surface-300 p-1 sm:grid-cols-4 sm:rounded-full">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-full px-2 text-[15px] font-semibold ${active ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
