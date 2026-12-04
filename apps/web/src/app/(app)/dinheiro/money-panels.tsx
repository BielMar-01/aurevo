"use client";

import { useState } from "react";

const TABS = [
  { key: "summary", label: "Saldo" },
  { key: "accounts", label: "Contas" },
  { key: "bills", label: "A pagar" },
  { key: "recent", label: "Lançamentos" },
] as const;
type Key = (typeof TABS)[number]["key"];

interface Props {
  /** Contas vencidas: o número aparece na aba "A pagar". */
  overdue: number;
  summary: React.ReactNode;
  accounts: React.ReactNode;
  bills: React.ReactNode;
  recent: React.ReactNode;
}

/**
 * No celular, uma parte do Dinheiro por vez, com abas fixas no topo: nada de rolar por quilômetros até achar
 * o que queria. Nas telas largas aparece tudo de uma vez, em duas colunas, como antes.
 */
export function MoneyPanels({ overdue, summary, accounts, bills, recent }: Props) {
  const [active, setActive] = useState<Key>("summary");
  const show = (key: Key) => (active === key ? "" : "hidden lg:block");

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Partes do Dinheiro" className="sticky top-0 z-10 -mx-4 flex gap-1 bg-surface-100/95 px-4 py-2 backdrop-blur lg:hidden">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`money-tab-${tab.key}`}
            aria-selected={active === tab.key}
            aria-controls={`money-panel-${tab.key}`}
            onClick={() => {
              setActive(tab.key);
              window.scrollTo({ top: 0 });
            }}
            className={`relative min-h-11 flex-1 rounded-full px-2 text-[0.8125rem] font-semibold whitespace-nowrap ${active === tab.key ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
          >
            {tab.label}
            {tab.key === "bills" && overdue > 0 && (
              <span aria-label={`${overdue} atrasadas`} className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-negative px-1 text-[0.6875rem] leading-5 text-surface-200">
                {overdue}
              </span>
            )}
          </button>
        ))}
      </div>

      <div id="money-panel-summary" role="tabpanel" aria-labelledby="money-tab-summary" className={`flex flex-col gap-4 ${show("summary")}`}>
        {summary}
      </div>
      <div className={`items-start gap-4 lg:grid lg:grid-cols-2 ${active === "summary" ? "hidden lg:grid" : "flex flex-col"}`}>
        <div className="flex flex-col gap-4">
          <div id="money-panel-accounts" role="tabpanel" aria-labelledby="money-tab-accounts" className={show("accounts")}>
            {accounts}
          </div>
          <div id="money-panel-bills" role="tabpanel" aria-labelledby="money-tab-bills" className={`flex flex-col gap-4 ${show("bills")}`}>
            {bills}
          </div>
        </div>
        <div id="money-panel-recent" role="tabpanel" aria-labelledby="money-tab-recent" className={show("recent")}>
          {recent}
        </div>
      </div>
    </div>
  );
}
