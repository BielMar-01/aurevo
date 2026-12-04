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
    // No celular as cinco abas correm de lado, numa linha só, em vez de quebrar em duas.
    <nav aria-label="Dinheiro" className="mb-3 flex gap-1 overflow-x-auto rounded-full bg-surface-300 p-1 [scrollbar-width:none] sm:grid sm:grid-cols-5 [&::-webkit-scrollbar]:hidden">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            ref={(node) => {
              // A aba atual fica à vista, mesmo quando a linha corre de lado.
              if (active) node?.scrollIntoView({ inline: "center", block: "nearest" });
            }}
            className={`flex min-h-11 shrink-0 items-center justify-center rounded-full px-4 text-[0.9375rem] font-semibold whitespace-nowrap sm:col-span-1 sm:px-2 ${active ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
