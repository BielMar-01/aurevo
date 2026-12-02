"use client";

import { formatBRL, MIN_SEARCH, plain, searchLocal, todayInSaoPaulo, type HitGroup } from "@aurevo/core";
import { useEffect, useState } from "react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { SyncBanner } from "../hoje/sync-banner";

interface MoneyHit {
  id: string;
  kind: string;
  amountCents: number;
  day: string;
  category: string | null;
  description: string | null;
}

type Money =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "offline" }
  | { state: "done"; hits: MoneyHit[]; total: number };

const KIND: Record<string, string> = {
  expense: "gasto",
  income: "receita",
  transfer: "transferência",
  reimbursement: "recebimento",
};

const dayOf = (instant: string) => todayInSaoPaulo(new Date(instant));
const shortDate = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

/** Os lançamentos vêm do servidor: sem internet, a busca avisa e segue com o resto. */
function useMoneyHits(query: string): Money {
  const [money, setMoney] = useState<Money>({ state: "idle" });
  const enough = plain(query).length >= MIN_SEARCH;

  useEffect(() => {
    if (!enough) return;
    const controller = new AbortController();
    // Espera a pessoa parar de digitar.
    const timer = setTimeout(() => {
      setMoney({ state: "loading" });
      fetch(`/api/search?q=${encodeURIComponent(query)}`, { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(String(response.status));
          const body = (await response.json()) as { hits: MoneyHit[]; total: number };
          setMoney({ state: "done", ...body });
        })
        .catch((error: unknown) => {
          if (!(error instanceof DOMException && error.name === "AbortError")) setMoney({ state: "offline" });
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, enough]);

  return enough ? money : { state: "idle" };
}

function Group({ group }: { group: HitGroup }) {
  return (
    <section aria-label={group.label} className="card">
      <h2 className="font-display text-2xl font-semibold">{group.label}</h2>
      <ul className="ruled mt-1">
        {group.hits.map((hit) => (
          <li key={hit.id}>
            {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
            <a href={hit.href} className="flex min-h-12 flex-col justify-center py-1">
              <span className="font-semibold break-words">{hit.title}</span>
              {hit.detail && <span className="text-[0.8125rem] text-ink-muted">{hit.detail}</span>}
            </a>
          </li>
        ))}
      </ul>
      {group.more > 0 && (
        <p className="text-[0.8125rem] text-ink-muted">
          E mais {group.more}. Escreva mais letras para afinar a busca.
        </p>
      )}
    </section>
  );
}

function MoneyGroup({ money, query }: { money: Money; query: string }) {
  if (money.state === "idle") return null;
  const heading = <h2 className="font-display text-2xl font-semibold">Lançamentos</h2>;
  if (money.state === "loading") {
    return <section className="card">{heading}<p className="text-ink-muted">Procurando…</p></section>;
  }
  if (money.state === "offline") {
    return (
      <section className="card">
        {heading}
        <p className="text-ink-muted">Os lançamentos só aparecem na busca com internet.</p>
      </section>
    );
  }
  if (money.hits.length === 0) return null;
  return (
    <section aria-label="Lançamentos" className="card">
      {heading}
      <ul className="ruled mt-1">
        {money.hits.map((hit) => (
          <li key={hit.id}>
            <a
              href={`/dinheiro/lancamentos?mes=${hit.day.slice(0, 7)}&q=${encodeURIComponent(query)}`}
              className="flex min-h-12 items-center justify-between gap-3 py-1"
            >
              <span className="min-w-0">
                <span className="block font-semibold break-words">{hit.description ?? hit.category ?? "Lançamento"}</span>
                <span className="block text-[0.8125rem] text-ink-muted">
                  {shortDate(hit.day)} · {KIND[hit.kind] ?? hit.kind}
                  {hit.category && hit.description ? ` · ${hit.category}` : ""}
                </span>
              </span>
              <span className="shrink-0 font-display font-semibold tabular-nums">
                {formatBRL(hit.amountCents)}
              </span>
            </a>
          </li>
        ))}
      </ul>
      {money.total > money.hits.length && (
        <p className="text-[0.8125rem] text-ink-muted">
          E mais {money.total - money.hits.length}. Veja todos em Lançamentos, com o mês e os filtros.
        </p>
      )}
    </section>
  );
}

/** Procura em tudo o que o aparelho tem, e nos lançamentos quando há internet. */
export function SearchScreen({ userId }: { userId: string }) {
  const { view, loading, banner } = useOfflineData(userId);
  const [query, setQuery] = useState("");
  const money = useMoneyHits(query);
  const enough = plain(query).length >= MIN_SEARCH;
  const groups = view && enough ? searchLocal(view, query, dayOf) : [];
  const nothing =
    enough && view && groups.length === 0 && (money.state === "done" ? money.hits.length === 0 : money.state === "offline");

  return (
    <>
      <PageHeader title="Buscar" />
      <SyncBanner {...banner} />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <label className="flex flex-col gap-1 font-semibold">
          O que você procura?
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
            autoComplete="off"
            placeholder="Tarefa, hábito, lista, treino, gasto…"
            className="field font-normal"
          />
        </label>
        <p role="status" className="text-[0.8125rem] text-ink-muted empty:hidden">
          {!enough
            ? `Escreva pelo menos ${MIN_SEARCH} letras.`
            : nothing
              ? "Nada encontrado. Confira a escrita; acento e maiúscula não importam."
              : ""}
        </p>
        {view ? (
          <>
            {groups.map((group) => (
              <Group key={group.key} group={group} />
            ))}
            <MoneyGroup money={money} query={query} />
          </>
        ) : (
          <EmptyState>
            {loading
              ? "Carregando…"
              : "Ainda não há dados neste aparelho. Conecte-se uma vez para carregar."}
          </EmptyState>
        )}
      </div>
    </>
  );
}
