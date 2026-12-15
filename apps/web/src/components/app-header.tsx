"use client";

import { Bell, Contrast, Menu, PanelLeft, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { currentTheme, menuClosed, setMenuClosed, setTheme, subscribeAppearance } from "@/lib/appearance";
import { Avatar } from "./avatar";
import { openMenu } from "./menu-dialog";
import { locate } from "./nav-items";

const button =
  "flex size-11 shrink-0 items-center justify-center rounded-md border border-line bg-surface-200 text-ink shadow-sm";

/**
 * Cabeçalho de todas as telas (Aurevo-Lab): botão do menu, caminho da tela, Buscar, Avisos, Tema e
 * Perfil. O botão do menu recolhe o menu lateral no computador e abre o Índice no celular.
 */
export function AppHeader() {
  const pathname = usePathname();
  const closed = useSyncExternalStore(subscribeAppearance, menuClosed, () => false);
  const theme = useSyncExternalStore(subscribeAppearance, currentTheme, () => "light" as const);
  const where = locate(pathname);

  const toggleTheme = () => {
    const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    setTheme(dark ? "light" : "dark");
  };

  return (
    <header className="flex items-center gap-2 border-b border-line px-4 py-3 sm:px-6 nav:px-10">
      <button type="button" aria-haspopup="dialog" aria-label="Abrir o menu" onClick={openMenu} className={`${button} nav:hidden`}>
        <Menu aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        aria-label={closed ? "Abrir o menu lateral" : "Recolher o menu lateral"}
        aria-expanded={!closed}
        onClick={() => setMenuClosed(!closed)}
        className={`${button} hidden nav:flex`}
      >
        <PanelLeft aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      <p className="hidden min-w-0 flex-1 truncate text-[0.8125rem] text-ink-muted min-[400px]:block">
        {where ? (
          <>
            {where.chapter} / <span className="text-ink">{where.label}</span>
          </>
        ) : null}
      </p>
      <span aria-hidden className="flex-1 min-[400px]:hidden" />
      <Link href="/busca" aria-label="Buscar" className={button}>
        <Search aria-hidden className="size-5" strokeWidth={1.75} />
      </Link>
      <Link href="/avisos" aria-label="Avisos" className={button}>
        <Bell aria-hidden className="size-5" strokeWidth={1.75} />
      </Link>
      <button type="button" aria-label="Alternar entre claro e escuro" onClick={toggleTheme} className={button}>
        <Contrast aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      <Link href="/perfil" aria-label="Perfil" className="rounded-full">
        <Avatar />
      </Link>
    </header>
  );
}
