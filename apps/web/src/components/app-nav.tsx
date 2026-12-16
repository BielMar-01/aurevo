"use client";

import { Menu, PanelLeftClose, PanelLeftOpen, Plus, TableOfContents } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { menuClosed, setMenuClosed, subscribeAppearance } from "@/lib/appearance";
import { Logo } from "./logo";
import { openMenu } from "./menu-dialog";
import { BOTTOM_ITEMS, NAV_GROUPS, isActive, type NavItem } from "./nav-items";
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

/**
 * Menu lateral com grupos a partir de 1000px (pode ser recolhido para só ícones, e a escolha fica
 * salva); abaixo disso, barra de baixo com Hoje, Tarefas, Criar, Dinheiro e Menu (o Índice).
 */
export function AppNav() {
  const pathname = usePathname();
  const closed = useSyncExternalStore(subscribeAppearance, menuClosed, () => false);
  const [creating, setCreating] = useState(false);
  useEffect(() => void whenIdle(() => void loadCreateMenu()), []);
  /** Recolhido, o nome continua lá para quem usa leitor de tela. */
  const label = closed ? "sr-only" : "";

  const sideItem = ({ href, label: name, icon: Icon }: NavItem) => {
    const active = isActive(href, pathname);
    return (
      <li key={href}>
        <Link
          href={href}
          title={closed ? name : undefined}
          aria-current={active ? (pathname === href ? "page" : "true") : undefined}
          className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] ${closed ? "justify-center" : ""} ${
            active ? "bg-on-brand-deep/10 font-semibold text-aura" : "text-on-brand-deep-muted hover:text-on-brand-deep"
          }`}
        >
          <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
          <span className={label}>{name}</span>
        </Link>
      </li>
    );
  };

  return (
    <>
      {creating && <CreateMenu path={pathname} onClose={() => setCreating(false)} />}

      <nav
        aria-label="Principal"
        className="fixed inset-y-0 left-0 z-10 hidden w-(--menu-width) flex-col overflow-y-auto bg-brand-deep pt-(--safe-top) text-on-brand-deep nav:flex"
      >
        <div className={`flex px-4 py-5 ${closed ? "justify-center" : ""}`}>
          <Logo onDark showName={!closed} />
        </div>
        <div className="flex flex-col gap-1 px-2">
          <button
            type="button"
            aria-haspopup="dialog"
            title={closed ? "Novo registro" : undefined}
            onClick={() => setCreating(true)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-md bg-aura px-3 font-semibold text-on-aura shadow-md"
          >
            <Plus aria-hidden className="size-5" strokeWidth={2} />
            <span className={label}>Novo registro</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            title={closed ? "Índice" : undefined}
            onClick={openMenu}
            className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] text-on-brand-deep-muted hover:text-on-brand-deep ${closed ? "justify-center" : ""}`}
          >
            <TableOfContents aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
            <span className={label}>Índice</span>
          </button>
        </div>
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="mt-4 px-2">
            <p
              className={`px-3 pb-1 text-[0.6875rem] font-semibold tracking-label text-on-brand-deep-muted uppercase ${closed ? "sr-only" : ""}`}
            >
              {group.title}
            </p>
            <ul className="flex flex-col gap-0.5">{group.items.map(sideItem)}</ul>
          </div>
        ))}
        <div className="mt-auto flex flex-col gap-1 p-2 pb-[max(0.5rem,var(--safe-bottom))]">
          <SignOutButton variant="menu" compact={closed} />
          <button
            type="button"
            aria-expanded={!closed}
            onClick={() => setMenuClosed(!closed)}
            className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-on-brand-deep-muted ${closed ? "justify-center" : ""}`}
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

      <nav
        aria-label="Barra de baixo"
        className="fixed inset-x-0 bottom-0 z-10 rounded-t-2xl bg-brand-deep pb-(--safe-bottom) text-on-brand-deep shadow-lg nav:hidden"
      >
        <ul className="grid h-18 grid-cols-5 items-center px-2">
          {BOTTOM_ITEMS.slice(0, 2).map(({ href, label: name, icon: Icon }) => (
            <li key={href}>{bottomLink(href, name, Icon, isActive(href, pathname), pathname === href)}</li>
          ))}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setCreating(true)}
              className="mx-auto flex size-13 items-center justify-center rounded-full bg-aura text-on-aura shadow-md"
            >
              <Plus aria-hidden className="size-7" strokeWidth={1.75} />
              <span className="sr-only">Criar</span>
            </button>
          </li>
          {BOTTOM_ITEMS.slice(2).map(({ href, label: name, icon: Icon }) => (
            <li key={href}>{bottomLink(href, name, Icon, isActive(href, pathname), pathname === href)}</li>
          ))}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={openMenu}
              className="flex min-h-13 w-full flex-col items-center justify-center gap-0.5 rounded-md text-[0.75rem] text-on-brand-deep-muted"
            >
              <Menu aria-hidden className="size-5" strokeWidth={1.75} />
              Menu
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}

function bottomLink(href: string, name: string, Icon: NavItem["icon"], active: boolean, exact: boolean) {
  return (
    <Link
      href={href}
      aria-current={active ? (exact ? "page" : "true") : undefined}
      className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-md text-[0.75rem] ${
        active ? "font-semibold text-aura" : "text-on-brand-deep-muted"
      }`}
    >
      <Icon aria-hidden className="size-5" strokeWidth={1.75} />
      {name}
    </Link>
  );
}
