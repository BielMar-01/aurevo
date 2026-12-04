"use client";

import {
  agendaByDay,
  cellOf,
  defaultSpace,
  formatBRL,
  monthWeeks,
  overdueTasks,
  shiftMonthKey,
  upcomingDays,
  type AgendaDay,
  type GoalEnd,
  type Person,
  type SharedSpace,
} from "@aurevo/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { ModalButton } from "@/components/modal";
import { PeriodSections } from "@/components/period-sections";
import { EmptyState, PageHeader } from "@/components/page-header";
import type { MoneySummary } from "@/lib/money-summary";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { NewItemForm } from "../hoje/new-item-form";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { TaskRows } from "../hoje/task-list";
import { TaskTabs } from "../tarefas/task-tabs";

const label = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" });
const dayHeading = label({ weekday: "long", day: "numeric", month: "long" });
const monthTitle = label({ month: "long", year: "numeric" });
const shortDay = label({ day: "numeric", month: "short" });
const at = (day: string) => new Date(`${day}T12:00:00Z`);

/** "Hoje", "Amanhã" ou "sexta-feira, 11 de dezembro". */
function heading(day: string, today: string) {
  const days = Math.round((at(day).getTime() - at(today).getTime()) / 86_400_000);
  if (days === 0) return "Hoje";
  if (days === 1) return "Amanhã";
  return dayHeading.format(at(day));
}

interface RowProps {
  waiting: Set<string>;
  spaces: SharedSpace[];
  people: Partial<Record<SharedSpace, Person[]>>;
  userId: string;
}

function Goals({ goals }: { goals: GoalEnd[] }) {
  if (goals.length === 0) return null;
  return (
    <ul aria-label="Fim de metas" className="ruled mt-2">
      {goals.map((goal) => (
        <li key={goal.id}>
          {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
          <a href={`/habitos#meta-${goal.id}`} className="flex min-h-12 items-center py-1">
            <span className="min-w-0 break-words">
              <span className="font-semibold">Fim da meta:</span> {goal.title}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Day({ entry, today, rows }: { entry: AgendaDay; today: string; rows: RowProps }) {
  return (
    <section aria-label={heading(entry.day, today)} className="card">
      <h3 className="font-display text-xl font-semibold first-letter:uppercase">{heading(entry.day, today)}</h3>
      {entry.tasks.length > 0 && (
        <PeriodSections items={entry.tasks} render={(list) => <TaskRows tasks={list} {...rows} />} />
      )}
      <Goals goals={entry.goals} />
    </section>
  );
}

/** As contas só vêm com internet. */
function Bills({ userId }: { userId: string }) {
  const [bills, setBills] = useState<MoneySummary["bills"]>([]);
  useEffect(() => {
    let live = true;
    fetch("/api/money", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const summary = (await response.json()) as MoneySummary;
        if (live && summary.userId === userId) setBills(summary.bills);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [userId]);
  if (bills.length === 0) return null;
  return (
    <section aria-label="Contas a vencer" className="card">
      <h3 className="font-display text-xl font-semibold">Contas a vencer</h3>
      <ul className="ruled mt-1">
        {bills.map((bill) => (
          <li key={bill.id}>
            <a href="/dinheiro" className="flex min-h-12 items-center justify-between gap-3 py-1">
              <span className="min-w-0 break-words">
                {bill.title}
                <span className="block text-[0.8125rem] text-ink-muted">vence {shortDay.format(at(bill.dueDay))}</span>
              </span>
              <span className="shrink-0 font-display font-semibold tabular-nums">{formatBRL(bill.amountCents)}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

function MonthGrid({ month, today, days, picked, onPick }: {
  month: string;
  today: string;
  days: Map<string, AgendaDay>;
  picked: string;
  onPick: (day: string) => void;
}) {
  return (
    <div className="card">
      <div aria-hidden className="grid grid-cols-7 text-center text-[0.8125rem] font-semibold text-ink-muted">
        {WEEKDAYS.map((name, i) => (
          <span key={i}>{name}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-1">
        {monthWeeks(month).flatMap((week, w) =>
          week.map((day, d) => {
            if (!day) return <span key={`${w}-${d}`} />;
            const cell = cellOf(days, day);
            const is = day === picked;
            const parts = [
              cell.open > 0 && `${cell.open} ${cell.open === 1 ? "aberta" : "abertas"}`,
              cell.done > 0 && `${cell.done} ${cell.done === 1 ? "feita" : "feitas"}`,
              cell.goals > 0 && "fim de meta",
            ].filter(Boolean);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={is}
                aria-label={`${at(day).getUTCDate()} de ${label({ month: "long" }).format(at(day))}${day === today ? ", hoje" : ""}${parts.length ? `: ${parts.join(", ")}` : ""}`}
                onClick={() => onPick(day)}
                className={`mx-auto flex size-11 flex-col items-center justify-center rounded-full ${is ? "bg-brand text-on-brand" : day === today ? "border-2 border-brand" : ""}`}
              >
                <span className="text-[0.9375rem] leading-4 font-semibold tabular-nums">{at(day).getUTCDate()}</span>
                <span aria-hidden className="mt-0.5 flex h-1.5 gap-0.5">
                  {cell.open > 0 && <span className={`size-1.5 rounded-full ${is ? "bg-on-brand" : "bg-brand"}`} />}
                  {cell.goals > 0 && <span className={`size-1.5 rounded-sm ${is ? "bg-on-brand" : "bg-aura"} ring-1 ring-line-strong`} />}
                  {cell.open === 0 && cell.done > 0 && <span className={`size-1.5 rounded-full ${is ? "bg-on-brand" : "bg-ink-subtle"} opacity-60`} />}
                </span>
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

type Mode = "list" | "month";

/** As tarefas e as metas por dia. Lê do aparelho, então abre sem internet. */
export function AgendaScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, banner } = useOfflineData(userId);
  const [mode, setMode] = useState<Mode>("list");
  const [shown, setShown] = useState<string>();
  const [chosen, setChosen] = useState<string>();

  const month = shown ?? today.slice(0, 7);
  // O dia aberto: o escolhido, se está neste mês; senão hoje (no mês atual) ou o primeiro.
  const picked =
    chosen && chosen.startsWith(month) ? chosen : today.startsWith(month) ? today : `${month}-01`;
  const spaces = view ? sharedSpacesIn(view) : [];
  const rows: RowProps | null = view
    ? { waiting, spaces, userId, people: { couple: view.couple?.people, family: view.family?.people } }
    : null;
  const days = view ? agendaByDay(view) : new Map<string, AgendaDay>();

  const add = (day: string) =>
    view && (
      <ModalButton label="Novo compromisso" title="Novo compromisso" variant="primary" className="w-full">
        <NewItemForm
          kind="task"
          label="O que é"
          defaultDay={day}
          spaces={spaces}
          people={{ couple: view.couple?.people, family: view.family?.people }}
          initial={defaultSpace(view)}
        />
      </ModalButton>
    );

  const upcoming = view ? upcomingDays(view, today) : [];
  const late = view ? overdueTasks(view, today) : [];

  return (
    <>
      <PageHeader title="Tarefas" />
      <TaskTabs current="/agenda" />
      <SyncBanner {...banner} />
      {view && rows ? (
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <div role="group" aria-label="Como ver a agenda" className="grid grid-cols-2 gap-1 rounded-full bg-surface-300 p-1">
            {([["list", "Próximos dias"], ["month", "Mês"]] as const).map(([key, text]) => (
              <button
                key={key}
                type="button"
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
                className={`min-h-11 rounded-full font-semibold ${mode === key ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
              >
                {text}
              </button>
            ))}
          </div>

          {mode === "list" ? (
            <>
              {add(today)}
              {late.length > 0 && (
                <section aria-label="Atrasadas" className="card">
                  <h3 className="font-display text-xl font-semibold text-negative">Atrasadas</h3>
                  <TaskRows tasks={late} {...rows} />
                </section>
              )}
              {upcoming.map((entry) => (
                <Day key={entry.day} entry={entry} today={today} rows={rows} />
              ))}
              {late.length === 0 && upcoming.length === 0 && (
                <EmptyState>Nada com data nos próximos 30 dias. Toque em “Novo compromisso” para marcar um.</EmptyState>
              )}
              <Bills userId={userId} />
              <section aria-label="Calendário externo" className="card">
                <h3 className="font-display text-xl font-semibold">Calendário externo</h3>
                <p className="text-ink-muted">
                  Leve as tarefas e contas em aberto para o Google, a Apple ou o Outlook, ou traga compromissos de lá.
                </p>
                {/* Download e navegação completa: sem rede, o service worker entrega a tela guardada. */}
                <a href="/api/calendar" download className="mt-1 flex min-h-11 items-center font-semibold text-brand">
                  Baixar um arquivo para outro calendário (.ics)
                </a>
                <a href="/agenda/assinar" className="flex min-h-11 items-center font-semibold text-brand">
                  Assinar no calendário (atualiza sozinho)
                </a>
                <a href="/agenda/importar" className="flex min-h-11 items-center font-semibold text-brand">
                  Importar de outro calendário
                </a>
              </section>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <button type="button" aria-label="Mês anterior" onClick={() => setShown(shiftMonthKey(month, -1))} className="flex size-11 items-center justify-center rounded-full border border-line-strong">
                  <ChevronLeft aria-hidden className="size-5" />
                </button>
                <h2 className="font-display text-2xl font-semibold first-letter:uppercase">{monthTitle.format(at(`${month}-01`))}</h2>
                <button type="button" aria-label="Mês seguinte" onClick={() => setShown(shiftMonthKey(month, 1))} className="flex size-11 items-center justify-center rounded-full border border-line-strong">
                  <ChevronRight aria-hidden className="size-5" />
                </button>
              </div>
              <MonthGrid month={month} today={today} days={days} picked={picked} onPick={setChosen} />
              {days.get(picked) ? (
                <Day entry={days.get(picked)!} today={today} rows={rows} />
              ) : (
                <p role="status" className="card text-ink-muted">
                  Nada marcado em {shortDay.format(at(picked))}.
                </p>
              )}
              {add(picked)}
              <p className="text-[0.8125rem] text-ink-muted">
                Uma tarefa que se repete aparece só na próxima data. Pontos: azul tem tarefa aberta; quadrado amarelo é o fim de uma meta.
              </p>
            </>
          )}
        </div>
      ) : (
        <EmptyState>
          {loading ? "Carregando…" : "Ainda não há dados neste aparelho. Conecte-se uma vez para carregar."}
        </EmptyState>
      )}
    </>
  );
}
