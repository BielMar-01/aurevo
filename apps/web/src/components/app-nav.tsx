"use client";

import { House, ListTodo, Plus, Target, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";

// Ordem da barra inferior: o lançamento fica no centro. Espaços, no celular, fica no topo.
const ITEMS = [
  { href: "/hoje", label: "Hoje", icon: House },
  { href: "/tarefas", label: "Tarefas", icon: ListTodo },
  { href: "/lancar", label: "Lançar", icon: Plus, launch: true },
  { href: "/habitos", label: "Hábitos", icon: Target },
  { href: "/dinheiro", label: "Dinheiro", icon: Wallet },
  { href: "/espacos", label: "Espaços", icon: Users, wide: true },
];

/** Barra inferior no celular, trilho no tablet e barra lateral no desktop. */
export function AppNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface-200 pb-[env(safe-area-inset-bottom)] sm:inset-y-0 sm:right-auto sm:w-24 sm:border-t-0 sm:border-r sm:pb-0 lg:w-[264px]"
    >
      <div className="hidden px-6 py-6 sm:block">
        <span className="hidden lg:inline">
          <Logo />
        </span>
        <span className="flex justify-center lg:hidden">
          <Logo showName={false} />
        </span>
      </div>
      <ul className="grid h-16 grid-cols-5 items-center px-2 sm:flex sm:h-auto sm:flex-col sm:items-stretch sm:gap-2">
        {ITEMS.map(({ href, label, icon: Icon, launch, wide }) => {
          // As listas fazem parte de Tarefas, e as abas de Dinheiro, de Dinheiro.
          const active =
            pathname === href ||
            pathname.startsWith(`${href}/`) ||
            (href === "/tarefas" && pathname === "/listas");
          return (
            // No trilho e na barra lateral, o lançamento vai para o fim da lista.
            <li key={href} className={launch ? "sm:order-last" : wide ? "hidden sm:block" : undefined}>
              <Link
                href={href}
                aria-current={active ? (pathname === href ? "page" : "true") : undefined}
                className={
                  launch
                    ? "mx-auto flex size-13 items-center justify-center rounded-full bg-aura font-semibold text-on-aura shadow-md sm:size-14 lg:w-full lg:gap-2"
                    : `flex min-h-13 flex-col items-center justify-center gap-1 rounded-md text-[11px] font-semibold lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-[15px] ${
                        active ? "bg-brand-soft text-brand-soft-ink" : "text-ink-muted"
                      }`
                }
              >
                <Icon aria-hidden className="size-6" strokeWidth={1.75} />
                <span className={launch ? "sr-only lg:not-sr-only" : undefined}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
