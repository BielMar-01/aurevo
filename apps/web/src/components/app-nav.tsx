"use client";

import {
  Dumbbell,
  Flag,
  HeartPulse,
  PawPrint,
  House,
  ListTodo,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Target,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { menuClosed, setMenuClosed, subscribeAppearance } from "@/lib/appearance";
import { Logo } from "./logo";
import { SignOutButton } from "./sign-out-button";

/**
 * O menu "+" traz os formulários (e as ilustrações), que só servem quando ele abre: fora da primeira
 * carga. Em repouso o navegador baixa o arquivo, para o service worker guardá-lo e o "+" abrir sem
 * internet (criar tarefa offline é uma regra do app).
 */
const loadCreateMenu = () => import("./create-menu").then((module) => module.CreateMenu);
const CreateMenu = dynamic(loadCreateMenu);
const whenIdle = (task: () => void) =>
  typeof window.requestIdleCallback === "function"
    ? window.requestIdleCallback(task, { timeout: 5000 })
    : globalThis.setTimeout(task, 2000);

// Ordem da barra inferior: o "+" fica no centro. Treinos, Espaços e Perfil, no celular, no topo.
const ITEMS = [
  { href: "/hoje", label: "Hoje", icon: House },
  { href: "/tarefas", label: "Tarefas", icon: ListTodo },
  // Não troca de tela: abre o modal por cima de onde a pessoa está.
  { href: "/lancar", label: "Criar", icon: Plus, launch: true },
  { href: "/habitos", label: "Hábitos", icon: Target },
  { href: "/dinheiro", label: "Dinheiro", icon: Wallet },
  { href: "/busca", label: "Buscar", icon: Search, wide: true },
  { href: "/treinos", label: "Treinos", icon: Dumbbell, wide: true },
  { href: "/metas", label: "Metas", icon: Flag, wide: true },
  { href: "/casa", label: "Casa e pets", icon: PawPrint, wide: true },
  { href: "/saude", label: "Saúde", icon: HeartPulse, wide: true },
  { href: "/espacos", label: "Espaços", icon: Users, wide: true },
  { href: "/perfil", label: "Perfil", icon: UserRound, wide: true },
  { href: "/configuracoes", label: "Ajustes", icon: Settings, wide: true },
];

/** Barra inferior no celular; menu lateral, que pode ser recolhido, nas telas maiores. */
export function AppNav() {
  const pathname = usePathname();
  const closed = useSyncExternalStore(subscribeAppearance, menuClosed, () => false);
  const [creating, setCreating] = useState(false);
  useEffect(() => void whenIdle(() => void loadCreateMenu()), []);
  /** Com o menu recolhido, o nome continua lá para quem usa leitor de tela. */
  const label = closed ? "lg:sr-only" : "";

  return (
    <>
    {creating && <CreateMenu path={pathname} onClose={() => setCreating(false)} />}
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 bg-brand-deep pb-[env(safe-area-inset-bottom)] text-on-brand-deep sm:inset-y-0 sm:right-auto sm:flex sm:w-(--menu-width) sm:flex-col sm:overflow-y-auto sm:pb-0"
    >
      <div className="hidden px-4 py-5 sm:flex sm:justify-center">
        <span className={closed ? "hidden" : "hidden lg:inline"}>
          <Logo onDark />
        </span>
        <span className={closed ? "flex" : "flex lg:hidden"}>
          <Logo onDark showName={false} />
        </span>
      </div>
      <ul className="grid h-18 grid-cols-5 items-center px-2 sm:flex sm:h-auto sm:flex-col sm:items-stretch sm:gap-1">
        {ITEMS.map(({ href, label: name, icon: Icon, launch, wide }) => {
          // As listas fazem parte de Tarefas, e as abas de Dinheiro, de Dinheiro.
          const active =
            pathname === href ||
            pathname.startsWith(`${href}/`) ||
            (href === "/tarefas" && (pathname === "/listas" || pathname === "/agenda"));
          if (launch) {
            return (
              // No menu lateral, o "+" vai para o fim da lista.
              <li key={href} className="sm:order-last">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  title={closed ? name : undefined}
                  onClick={() => setCreating(true)}
                  className={`mx-auto flex size-13 items-center justify-center gap-2 rounded-full bg-aura font-semibold text-on-aura shadow-md sm:mt-3 ${closed ? "" : "lg:w-full lg:rounded-md"}`}
                >
                  <Icon aria-hidden className="size-7" strokeWidth={1.75} />
                  <span className={`sr-only ${closed ? "" : "lg:not-sr-only"}`}>{name}</span>
                </button>
              </li>
            );
          }
          return (
            <li key={href} className={wide ? "hidden sm:block" : undefined}>
              <Link
                href={href}
                title={closed ? name : undefined}
                aria-current={active ? (pathname === href ? "page" : "true") : undefined}
                className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-md font-display text-[1.0625rem] sm:text-[0.8125rem] ${closed ? "" : "lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-lg"} ${
                  active ? "font-semibold text-aura" : "text-on-brand-deep-muted"
                }`}
              >
                <Icon aria-hidden className="hidden size-5 sm:block" strokeWidth={1.75} />
                <span className={label}>{name}</span>
                {/* No celular, o item atual ganha um traço de marca-texto. */}
                <span
                  aria-hidden
                  className={`h-0.5 w-6 rounded-full sm:hidden ${active ? "bg-aura" : "bg-transparent"}`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto hidden flex-col gap-1 p-2 sm:flex">
        <SignOutButton variant="menu" compact={closed} />
        <button
          type="button"
          aria-expanded={!closed}
          onClick={() => setMenuClosed(!closed)}
          className={`hidden min-h-11 items-center justify-center gap-3 rounded-md text-on-brand-deep-muted lg:flex ${closed ? "" : "lg:justify-start lg:px-4"}`}
        >
          {closed ? (
            <PanelLeftOpen aria-hidden className="size-5" />
          ) : (
            <PanelLeftClose aria-hidden className="size-5" />
          )}
          <span className={label}>{closed ? "Abrir menu" : "Fechar menu"}</span>
        </button>
      </div>
    </nav>
    </>
  );
}
