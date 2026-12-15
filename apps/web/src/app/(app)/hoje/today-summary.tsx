"use client";

import { formatBRL } from "@aurevo/core";
import Link from "next/link";
import { ModalButton } from "@/components/modal";
import { Stat, StatGrid } from "@/components/ui";
import { horizonText } from "@/lib/horizon-text";
import { useMoneySummary } from "./money-panel";

const action = "button-ghost !min-h-11 !px-4";

interface Props {
  userId: string;
  showMoney: boolean;
  /** Feitas e total de hoje; ausente quando o bloco está escondido em Personalizar Hoje. */
  tasks?: { done: number; total: number };
  habits?: { done: number; total: number };
}

/** O dinheiro livre. RN-068 e RN-069: o cálculo fica a um toque, e valor negativo não usa vermelho. */
function MoneyStat({ userId }: { userId: string }) {
  const { state, refresh } = useMoneySummary(userId);
  const label = "Dinheiro realmente livre";
  if (state.kind === "hidden") return null;
  if (state.kind === "loading") return <Stat tone="deep" label={label} value="…" note="Carregando" />;
  if (state.kind === "offline") return <Stat tone="deep" label={label} value="—" note="Precisa de internet" />;
  if (state.kind === "error") {
    return (
      <Stat
        tone="deep"
        label={label}
        value="—"
        note="Não consegui carregar"
        action={
          <button type="button" onClick={() => void refresh()} className={action}>
            Tentar de novo
          </button>
        }
      />
    );
  }
  const { overview, accounts, receivableCents } = state.summary;
  if (accounts.length === 0) {
    return (
      <Stat
        tone="deep"
        label={label}
        value="Sem conta"
        note="Cadastre uma conta para ver o número."
        action={
          <Link href="/dinheiro" className={action}>
            Cadastrar uma conta
          </Link>
        }
      />
    );
  }
  const short = overview.shortfallCents > 0;
  const receivable = receivableCents > 0 ? `A receber de terceiros: ${formatBRL(receivableCents)} · ` : "";
  return (
    <Stat
      tone="deep"
      label={label}
      value={<span className="tabular-nums">{short ? `Faltam ${formatBRL(overview.shortfallCents)}` : formatBRL(overview.freeCents)}</span>}
      note={`${receivable}${horizonText(overview.horizon)}`}
      action={
        <ModalButton label="Ver o cálculo" title="Dinheiro realmente livre" variant="ghost" className="!mt-0 !min-h-11 !px-4">
          <dl className="space-y-2">
            {overview.lines.map((line) => (
              <div key={line.key} className="flex justify-between gap-4">
                <dt className="text-ink-muted">{line.label}</dt>
                <dd className="font-display font-semibold tabular-nums">{formatBRL(line.amountCents)}</dd>
              </div>
            ))}
          </dl>
        </ModalButton>
      }
    />
  );
}

/** Os três cartões do topo de Hoje: Dinheiro livre, Tarefas e Hábitos (Aurevo-Lab). */
export function TodaySummary({ userId, showMoney, tasks, habits }: Props) {
  const count = Number(showMoney) + Number(Boolean(tasks)) + Number(Boolean(habits));
  if (count === 0) return null;
  return (
    <StatGrid columns={count === 3 ? 3 : 2}>
      {showMoney && <MoneyStat userId={userId} />}
      {tasks && (
        <Stat
          label="Tarefas"
          value={`${tasks.done} / ${tasks.total}`}
          progress={{ value: tasks.done, max: tasks.total, label: "Tarefas de hoje feitas" }}
          action={
            <a href="/tarefas" className={action}>
              Ver tarefas
            </a>
          }
        />
      )}
      {habits && (
        <Stat
          label="Hábitos"
          value={`${habits.done} / ${habits.total}`}
          progress={{ value: habits.done, max: habits.total, label: "Hábitos de hoje feitos" }}
          action={
            <a href="/habitos" className={action}>
              Ver hábitos
            </a>
          }
        />
      )}
    </StatGrid>
  );
}
