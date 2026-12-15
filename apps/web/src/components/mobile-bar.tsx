import { Search, Settings } from "lucide-react";
import Link from "next/link";
import { MOBILE_SHORTCUTS } from "./nav-items";
import { Avatar } from "./avatar";
import { Logo } from "./logo";

/**
 * Topo do celular: a marca, a busca, os ajustes e o perfil, e logo abaixo os atalhos que a barra de
 * baixo não comporta (uma faixa que rola de lado). A partir do tablet o menu lateral cobre tudo isto.
 */
export function MobileBar() {
  const icon =
    "flex size-11 items-center justify-center rounded-md border border-line bg-surface-200 text-ink shadow-sm";
  return (
    <div className="px-4 pt-3 sm:hidden">
      <div className="flex items-center justify-between gap-2 text-brand">
        <Logo />
        <div className="flex items-center gap-1.5 text-ink">
          <Link href="/busca" aria-label="Buscar" className={icon}>
            <Search aria-hidden className="size-5" strokeWidth={1.75} />
          </Link>
          <Link href="/configuracoes" aria-label="Configurações" className={icon}>
            <Settings aria-hidden className="size-5" strokeWidth={1.75} />
          </Link>
          <Link href="/perfil" aria-label="Perfil" className="rounded-full">
            <Avatar />
          </Link>
        </div>
      </div>
      <nav aria-label="Atalhos" className="-mx-4 mt-2 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="flex w-max gap-1.5">
          {MOBILE_SHORTCUTS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface-200 px-4 font-semibold text-ink shadow-sm"
              >
                <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
