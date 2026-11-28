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
    <nav aria-label="Dinheiro" className="mb-4 flex gap-1 overflow-x-auto rounded-full bg-surface-300 p-1">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 flex-1 shrink-0 items-center justify-center rounded-full px-3 text-[15px] font-semibold ${active ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
