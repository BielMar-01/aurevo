"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/dinheiro", label: "Resumo" },
  { href: "/dinheiro/cartoes", label: "Cartões" },
  { href: "/dinheiro/lancamentos", label: "Lançamentos" },
  { href: "/dinheiro/planejamento", label: "Planejamento" },
  { href: "/dinheiro/fechamento", label: "Fechamento" },
];

export function MoneyTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dinheiro" className="mb-4 grid grid-cols-6 gap-1 rounded-3xl bg-surface-300 p-1 sm:grid-cols-5 sm:rounded-full">
      {TABS.map((tab, index) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            // No celular são três em cima e dois embaixo.
            className={`flex min-h-11 items-center justify-center rounded-full px-2 text-[0.9375rem] font-semibold sm:col-span-1 ${index < 3 ? "col-span-2" : "col-span-3"} ${active ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
