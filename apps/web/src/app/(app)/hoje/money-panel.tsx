"use client";

import { Heading } from "@/components/ui";
import { dueAtFromDay, dueStatus, formatBRL } from "@aurevo/core";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { ModalButton } from "@/components/modal";
import { MONEY_CHANGED } from "@/lib/entry-modal";
import { AlertList } from "@/components/alert-list";
import { SelectField } from "@/components/fields";
import { FreeMoneyCard } from "@/components/free-money-card";
import { shortDay } from "@/lib/format-day";
import { horizonText } from "@/lib/horizon-text";
import type { MoneySummary } from "@/lib/money-summary";
import { payBill } from "../dinheiro/actions";

const BUDGETS_SHOWN = 3;

const payAccountKey = (userId: string) => `aurevo-conta-pagar:${userId}`;
/** A conta com que a pessoa pagou uma conta da última vez, só neste aparelho. */
function rememberedAccount(userId: string): string | null {
  try {
    return localStorage.getItem(payAccountKey(userId));
  } catch {
    return null;
  }
}
function rememberAccount(userId: string, account: string) {
  try {
    localStorage.setItem(payAccountKey(userId), account);
  } catch {
    // Sem espaço: a próxima vez pergunta de novo.
  }
}

/**
 * Conta que vence hoje ou já venceu: a Aurevo sugere o pagamento com a conta de sempre e a pessoa só confirma.
 * Nada é lançado sem esse toque.
 */
function SuggestedPayment({
  bill,
  account,
  userId,
  onPaid,
}: {
  bill: MoneySummary["bills"][number];
  account: { id: string; name: string };
  userId: string;
  onPaid: () => Promise<void>;
}) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  return (
    <div className="mt-2 rounded-md bg-note p-3">
      <p className="text-[0.8125rem]">
        {bill.income ? "Entrou " : "Pagar "}
        <b className="tabular-nums">{formatBRL(bill.amountCents)}</b> {bill.income ? "em" : "com"} <b>{account.name}</b>?
      </p>
      <button
        type="button"
        className="button-primary mt-2 min-h-11"
        disabled={state === "busy"}
        aria-label={`Confirmar: ${bill.title}, ${formatBRL(bill.amountCents)}, ${account.name}`}
        onClick={async () => {
          setState("busy");
          const form = new FormData();
          form.set("bill", bill.id);
          form.set("account", account.id);
          const result = await payBill(form);
          if (result.error) return setState("error");
          rememberAccount(userId, account.id);
          await onPaid();
        }}
      >
        {state === "busy" ? "Registrando…" : "Confirmar"}
      </button>
      {state === "error" && <p role="alert" className="mt-1 text-negative">Não consegui registrar. Tente de novo ou use Pagar.</p>}
    </div>
  );
}

/** As categorias com o orçamento mais apertado do mês: "faltam R$ X em Mercado". */
function BudgetCard({ lines }: { lines: MoneySummary["budgets"] }) {
  return (
    <section className="card" aria-label="Orçamento do mês">
      <Heading level={2}>Orçamento do mês</Heading>
      <ul className="mt-2 divide-y divide-line">
        {lines.slice(0, BUDGETS_SHOWN).map((line) => (
          <li key={line.category} className="py-3">
            <p className="font-semibold break-words">{line.category}</p>
            <p className={`text-[0.8125rem] ${line.over ? "font-semibold text-negative" : "text-ink-muted"}`}>
              {line.over
                ? `Passou ${formatBRL(-line.leftCents)} do previsto de ${formatBRL(line.budgetCents)}`
                : `Faltam ${formatBRL(line.leftCents)} de ${formatBRL(line.budgetCents)}`}
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <div
                className={`bar-x h-full rounded-full ${line.over ? "bg-negative" : "bg-brand"}`}
                style={{ width: `${line.percent}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <Link href="/dinheiro/planejamento" className="inline-flex min-h-11 items-center text-[0.8125rem] font-semibold text-brand">
        {lines.length > BUDGETS_SHOWN ? `Ver as ${lines.length} categorias` : "Ver o planejamento"}
      </Link>
    </section>
  );
}

type State =
  | { kind: "loading" }
  | { kind: "offline" }
  | { kind: "error" }
  | { kind: "hidden" }
  | { kind: "ready"; summary: MoneySummary };

/**
 * Último resumo recebido, só na memória desta aba (nunca no aparelho: um saldo antigo guardado enganaria).
 * Ao voltar para Hoje, a tela já mostra o que tinha e só pergunta ao servidor "mudou?".
 */
const lastSummary = new Map<string, { etag: string | null; summary: MoneySummary }>();

export function useMoneySummary(userId: string) {
  const [state, setState] = useState<State>(() => {
    const known = lastSummary.get(userId);
    return known ? { kind: "ready", summary: known.summary } : { kind: "loading" };
  });
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    let next: State;
    try {
      const known = lastSummary.get(userId);
      const response = await fetch("/api/money", {
        cache: "no-store",
        ...(known?.etag ? { headers: { "If-None-Match": known.etag } } : {}),
      });
      if (response.status === 304 && known) {
        next = { kind: "ready", summary: known.summary };
      } else if (response.ok) {
        const summary = (await response.json()) as MoneySummary;
        // Outra pessoa entrou neste aparelho: a tela aberta não é dela.
        if (summary.userId === userId) lastSummary.set(userId, { etag: response.headers.get("ETag"), summary });
        next = summary.userId === userId ? { kind: "ready", summary } : { kind: "hidden" };
      } else {
        // Sessão vencida já é avisada pela faixa de sincronização.
        next = { kind: response.status === 401 ? "hidden" : "error" };
      }
    } catch {
      next = { kind: "offline" };
    }
    // Uma resposta antiga não pode passar por cima de uma mais nova.
    if (request === latest.current) setState(next);
  }, [userId]);

  useEffect(() => {
    const online = () => void refresh();
    const offline = () => {
      latest.current++;
      setState({ kind: "offline" });
    };
    const visible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const first = setTimeout(online, 0);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    window.addEventListener(MONEY_CHANGED, online);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearTimeout(first);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      window.removeEventListener(MONEY_CHANGED, online);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh]);

  return { state, refresh };
}

/** Em Hoje cabem poucas linhas: o resto está em Dinheiro. */
const BILLS_SHOWN = 3;
const ALERTS_SHOWN = 2;

interface PanelProps {
  userId: string;
  showMoney: boolean;
  showBills: boolean;
  /** Falso quando o cartão Dinheiro livre já está no topo de Hoje (today-summary.tsx). */
  free?: boolean;
}

export function MoneyPanel({ userId, showMoney, showBills, free = true }: PanelProps) {
  const { state, refresh } = useMoneySummary(userId);

  if (state.kind === "loading" || state.kind === "hidden") return null;
  if (state.kind === "offline") {
    return <p className="card mb-4 text-ink-muted">Dinheiro livre e contas precisam de internet.</p>;
  }
  if (state.kind === "error") {
    return (
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-muted">Não consegui carregar o seu dinheiro.</p>
        <button type="button" onClick={() => void refresh()} className="button-ghost">
          Tentar de novo
        </button>
      </div>
    );
  }

  const { overview, bills, accounts, receivableCents, today, alerts, budgets } = state.summary;
  const hasAccounts = accounts.length > 0;
  const receivable =
    receivableCents > 0 ? `A receber de terceiros: ${formatBRL(receivableCents)} · ` : "";

  return (
    <div className="mb-4 grid items-start gap-4 lg:grid-cols-2">
      {showMoney && alerts.length > 0 && (
        <div className="lg:col-span-2">
          <AlertList alerts={alerts.slice(0, ALERTS_SHOWN)} />
          {alerts.length > ALERTS_SHOWN && (
            <Link href="/dinheiro" className="inline-flex min-h-11 items-center text-[0.8125rem] font-semibold text-brand">
              Mais {alerts.length - ALERTS_SHOWN} em Dinheiro
            </Link>
          )}
        </div>
      )}
      {!showMoney || !free ? null : hasAccounts ? (
        <FreeMoneyCard result={overview} note={`${receivable}${horizonText(overview.horizon)}`} />
      ) : (
        <p className="card">
          <Link href="/dinheiro" className="font-semibold text-brand underline">
            Cadastre uma conta
          </Link>{" "}
          para ver o seu dinheiro livre aqui.
        </p>
      )}
      {showMoney && budgets.length > 0 && <BudgetCard lines={budgets} />}
      {showBills && (
      <section className="card">
        <Heading level={2}>Contas a vencer</Heading>
        {bills.length === 0 && (
          <p className="mt-3 text-ink-muted">Nada atrasado nem vencendo nos próximos 7 dias.</p>
        )}
        <ul className="divide-y divide-line">
          {bills.slice(0, BILLS_SHOWN).map((bill) => {
            const status = dueStatus(dueAtFromDay(bill.dueDay)!, new Date(`${today}T15:00:00Z`));
            return (
              <li key={bill.id} className="py-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">{bill.title}</p>
                    <p
                      className={`text-[0.8125rem] ${status === "overdue" ? "font-semibold text-negative" : "text-ink-muted"}`}
                    >
                      {status === "overdue" ? "atrasada, venceu " : "vence "}
                      {status === "today" ? "hoje" : shortDay(bill.dueDay)}
                    </p>
                  </div>
                  <p className="shrink-0 font-display text-[1.0625rem] font-semibold tabular-nums">
                    {formatBRL(bill.amountCents)}
                  </p>
                </div>
                {hasAccounts && status !== "upcoming" && (() => {
                  const wanted = accounts.find((a) => a.id === rememberedAccount(userId)) ?? accounts[0]!;
                  return <SuggestedPayment bill={bill} account={wanted} userId={userId} onPaid={refresh} />;
                })()}
                {hasAccounts && (
                  <ModalButton
                    label="Pagar"
                    ariaLabel={`Pagar: ${bill.title}`}
                    title={`Pagar ${bill.title}`}
                    variant="ghost"
                  >
                    <ActionForm
                      action={async (form) => {
                        const result = await payBill(form);
                        if (!result.error) {
                          rememberAccount(userId, String(form.get("account") ?? ""));
                          await refresh();
                        }
                        return result;
                      }}
                      submitLabel="Confirmar pagamento"
                      successMessage={`Pagamento registrado: ${bill.title}.`}
                    >
                      <input type="hidden" name="bill" value={bill.id} />
                      <p className="font-display text-2xl font-semibold tabular-nums">
                        {formatBRL(bill.amountCents)}
                      </p>
                      <SelectField
                        label="Pagar com"
                        name="account"
                        options={accounts.map((a) => ({ value: a.id, label: a.name }))}
                        defaultValue={rememberedAccount(userId) ?? undefined}
                      />
                    </ActionForm>
                  </ModalButton>
                )}
              </li>
            );
          })}
        </ul>
        <Link href="/dinheiro" className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand">
          {bills.length > BILLS_SHOWN
            ? `Ver tudo em Dinheiro (mais ${bills.length - BILLS_SHOWN})`
            : "Ver tudo em Dinheiro"}
        </Link>
      </section>
      )}
    </div>
  );
}
