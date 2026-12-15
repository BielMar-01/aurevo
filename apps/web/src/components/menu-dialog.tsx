"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { INDEX_CHAPTERS, NAV_GROUPS } from "./nav-items";

const EVENT = "aurevo:menu";

/** Abre o Índice de qualquer lugar (botão Menu da barra de baixo, do cabeçalho e do menu lateral). */
export const openMenu = () => window.dispatchEvent(new Event(EVENT));

const norm = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Menu rápido e Índice numa folha só (<dialog>: foco preso, Esc fecha, o resto fica inerte). Sem
 * busca mostra os grupos do menu e depois todas as telas por capítulo; com busca, só as que combinam.
 * No celular sobe de baixo; no computador é uma janela.
 */
export function MenuDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  const pathname = usePathname();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const open = () => {
      setQuery("");
      if (ref.current && !ref.current.open) ref.current.showModal();
    };
    window.addEventListener(EVENT, open);
    return () => window.removeEventListener(EVENT, open);
  }, []);

  // Ao trocar de tela, a folha fecha.
  useEffect(() => ref.current?.close(), [pathname]);

  const results = useMemo(() => {
    const wanted = norm(query.trim());
    if (!wanted) return null;
    return INDEX_CHAPTERS.flatMap(({ title: chapter, routes }) =>
      routes.filter((r) => norm(`${r.label} ${chapter}`).includes(wanted)).map((r) => ({ ...r, chapter })),
    );
  }, [query]);

  const link = "flex min-h-11 items-center rounded-md px-3 text-ink hover:bg-surface-300";

  return (
    <dialog
      ref={ref}
      aria-labelledby={title}
      className="modal"
      onClick={(event) => {
        // Tocar no fundo fecha: aqui não há nada digitado para perder.
        if (event.target === ref.current) ref.current?.close();
      }}
    >
      <header className="flex items-center gap-3 border-b border-line px-5 pt-3 pb-2">
        <h2 id={title} className="flex-1 py-2 font-display text-2xl font-semibold">
          Índice
        </h2>
        <button
          type="button"
          aria-label="Fechar"
          onClick={() => ref.current?.close()}
          className="flex size-11 items-center justify-center rounded-full text-ink-muted"
        >
          <X aria-hidden className="size-6" />
        </button>
      </header>
      <div className="modal-body">
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-line-strong bg-surface-200 px-3">
          <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
          <span className="sr-only">Buscar uma tela</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar uma tela"
            className="min-h-11 w-full bg-transparent text-base text-ink outline-none"
          />
        </label>

        {results ? (
          <ul className="mt-3" aria-live="polite">
            {results.length === 0 && <li className="px-3 py-3 text-ink-muted">Nenhuma tela com esse nome.</li>}
            {results.map(({ href, label, chapter }) => (
              <li key={href}>
                <Link href={href} className={`${link} justify-between gap-3`}>
                  <span>{label}</span>
                  <span className="text-[0.8125rem] text-ink-muted">{chapter}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {NAV_GROUPS.map((group) => (
              <section key={group.title} className="mt-4">
                <h3 className="label px-3">{group.title}</h3>
                <ul className="mt-1 grid grid-cols-2 gap-x-2">
                  {group.items.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <Link href={href} className={`${link} gap-3`}>
                        <Icon aria-hidden className="size-5 text-brand" strokeWidth={1.75} />
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <h3 className="mt-6 border-t border-line px-3 pt-4 font-display text-xl font-semibold">
              Todas as telas
            </h3>
            {INDEX_CHAPTERS.map(({ title: chapter, routes }) => (
              <section key={chapter} className="mt-3">
                <h4 className="label px-3">{chapter}</h4>
                <ul className="mt-1 grid grid-cols-2 gap-x-2">
                  {routes.map(({ href, label }) => (
                    <li key={href}>
                      <Link href={href} className={link}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </dialog>
  );
}
