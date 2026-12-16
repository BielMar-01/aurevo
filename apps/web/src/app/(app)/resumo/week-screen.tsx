"use client";

import { Heading, Stat, StatGrid } from "@/components/ui";
import { TaskTabs } from "../tarefas/task-tabs";
import { dueAtFromDay, dueStatus, formatBRL, inArea, timeLabel, weekReview, type WeekGoal } from "@aurevo/core";
import { useEffect, useState } from "react";
import { AreaChips } from "@/components/area-chips";
import { ShareButton } from "@/components/share-button";
import { useArea } from "@/lib/use-area";
import { PageHeader, NoDataState } from "@/components/page-header";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { shortDay } from "@/lib/format-day";
import type { MoneySummary } from "@/lib/money-summary";
import { HabitImage } from "../habitos/habit-image";
import { unitOf } from "../habitos/tracker-card";
import { formatShortDate } from "../hoje/format";
import { VisibilityLabel } from "../hoje/item-parts";
import { SyncBanner } from "../hoje/sync-banner";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** O texto é sempre positivo (RN-049). */
export function paceText({ habit, progress, daysLeft }: WeekGoal) {
  if (progress.status === "complete") return "Meta cumprida. Parabéns!";
  const pace =
    progress.ahead > 0 ? "à frente do ritmo" : progress.ahead === 0 ? "no ritmo" : "dá para retomar";
  // Na última semana, o que falta é o que importa.
  const need =
    daysLeft > 7
      ? `cerca de ${progress.perWeek} por semana`
      : `faltam ${progress.remaining} em ${plural(daysLeft, "dia", "dias")}`;
  return `${pace.charAt(0).toUpperCase()}${pace.slice(1)} · ${need} até ${shortDay(habit.tracker.end)}`;
}

/** As contas vêm do Dinheiro, que só existe com internet. */
function Bills({ userId }: { userId: string }) {
  const [state, setState] = useState<MoneySummary | "loading" | "unavailable">("loading");
  useEffect(() => {
    let current = true;
    fetch("/api/money", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const summary = (await response.json()) as MoneySummary;
        if (current) setState(summary.userId === userId ? summary : "unavailable");
      })
      .catch(() => current && setState("unavailable"));
    return () => {
      current = false;
    };
  }, [userId]);

  if (state === "loading") return null;
  if (state === "unavailable") {
    return <p className="mt-2 text-[0.8125rem] text-ink-muted">As contas a vencer precisam de internet.</p>;
  }
  if (state.bills.length === 0) return null;
  return (
    <>
      <h3 className="mt-3 font-semibold">Contas</h3>
      <ul aria-label="Contas a vencer" className="ruled">
        {state.bills.map((bill) => {
          const late = dueStatus(dueAtFromDay(bill.dueDay)!, new Date(`${state.today}T15:00:00Z`)) === "overdue";
          return (
            <li key={bill.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 break-words">
                {bill.title}
                <span className={`block text-[0.8125rem] ${late ? "font-semibold text-negative" : "text-ink-muted"}`}>
                  {late ? "atrasada, venceu " : "vence "}
                  {shortDay(bill.dueDay)}
                </span>
              </span>
              <span className="shrink-0 font-display font-semibold tabular-nums">
                {formatBRL(bill.amountCents)}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Os últimos e os próximos 7 dias. Lê do aparelho, então abre sem internet. */
export function WeekScreen({ userId }: { userId: string }) {
  const { view, today, loading, banner } = useOfflineData(userId);
  const [area] = useArea();
  // Em Trabalho ou Pessoal, o resumo conta só aquela área.
  const review = view && weekReview({ ...view, tasks: inArea(view.tasks, area), habits: inArea(view.habits, area) }, today, userId);

  return (
    <>
      <TaskTabs current="/resumo" />
      <PageHeader title="Resumo da semana" />
      <SyncBanner {...banner} />
      {review ? (
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <AreaChips />
          <div className="flex flex-wrap items-center gap-2">
            <a href="/resumo/revisao" className="button-primary self-start">Fazer a revisão guiada</a>
            {review.done.length + review.habits.length + review.workouts.count > 0 && (
              <ShareButton
                label="Compartilhar minha semana"
                card={{
                  kind: "week",
                  tasks: review.done.length,
                  marks: review.habits.reduce((sum, entry) => sum + entry.days, 0),
                  workouts: review.workouts.count,
                }}
              />
            )}
          </div>
          <section aria-label="Números dos últimos 7 dias">
            <StatGrid>
              <Stat tone="deep" label="Tarefas feitas" value={review.done.length} note={`De ${shortDay(review.from)} até hoje`} />
              <Stat label="Hábitos" value={review.habits.reduce((sum, entry) => sum + entry.days, 0)} note={review.habits.reduce((sum, entry) => sum + entry.days, 0) === 1 ? "marcação" : "marcações"} />
              <Stat
                label="Treinos"
                value={review.workouts.count}
                note={review.workouts.count > 0 ? `${Math.max(1, Math.round(review.workouts.seconds / 60))} min no total` : "nenhum nesses dias"}
              />
            </StatGrid>
          </section>

          {review.workouts.count > 0 && (
            // Navegação completa: a evolução precisa de internet.
            <a href="/treinos/evolucao" className="card flex items-center justify-between gap-3">
              <span>
                <span className="block font-display text-2xl font-semibold">Treinos</span>
                <span className="text-ink-muted">
                  {plural(review.workouts.count, "treino", "treinos")} em 7 dias,{" "}
                  {Math.max(1, Math.round(review.workouts.seconds / 60))} min no total.
                </span>
              </span>
              <span aria-hidden className="text-brand">›</span>
            </a>
          )}

          <section className="card">
            <Heading level={2}>Feito</Heading>
            {review.done.length === 0 && review.habits.length === 0 && (
              <p className="mt-2 text-ink-muted">Nada marcado nesses dias. A semana que vem é nova.</p>
            )}
            {review.done.length > 0 && (
              <ul aria-label="Tarefas feitas" className="ruled mt-2">
                {review.done.map((task) => (
                  <li key={task.id} className="py-2">
                    <p className="break-words">{task.title}</p>
                    <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-ink-muted">
                      {formatShortDate(task.doneAt!)}
                      <VisibilityLabel shared={task.shared} space={task.space} author={task.author} />
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {review.habits.length > 0 && (
              <>
                <h3 className="mt-3 font-semibold">Seus hábitos</h3>
                <ul aria-label="Hábitos da semana" className="ruled">
                  {review.habits.map(({ habit, days, amount }) => (
                    <li key={habit.id} className="flex items-center gap-3 py-2">
                      <HabitImage habit={habit} className="size-10" />
                      <p className="min-w-0 flex-1 break-words">{habit.title}</p>
                      <p className="shrink-0 text-right text-[0.8125rem] text-ink-muted">
                        <b className="font-display text-lg text-ink tabular-nums">{days}</b> de 7 dias
                        {amount !== null && habit.tracker && (
                          <span className="block">
                            {amount} {unitOf(habit.tracker)}
                          </span>
                        )}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {review.goals.length > 0 && (
            <section className="card">
              <Heading level={2}>Metas</Heading>
              <ul aria-label="Metas em andamento" className="ruled mt-2">
                {review.goals.map((goal) => (
                  <li key={goal.habit.id} className="py-2">
                    {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
                    <a href={`/habitos#meta-${goal.habit.id}`} className="flex items-center gap-3">
                      <HabitImage habit={goal.habit} className="size-10" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">{goal.habit.title}</span>
                        <span className="block text-[0.8125rem] text-ink-muted">{paceText(goal)}</span>
                      </span>
                      <span className="shrink-0 font-display text-lg tabular-nums">
                        {goal.progress.done} de {goal.habit.tracker.target}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card">
            <Heading level={2}>Pela frente</Heading>
            {review.upcoming.length === 0 ? (
              <p className="mt-2 text-ink-muted">Nenhuma tarefa com data para os próximos 7 dias.</p>
            ) : (
              <ul aria-label="Próximas tarefas" className="ruled mt-2">
                {review.upcoming.map((task) => {
                  const status = dueStatus(task.dueAt!);
                  return (
                    <li key={task.id} className="py-2">
                      <p className="break-words">{task.title}</p>
                      <p
                        className={`text-[0.8125rem] ${status === "overdue" ? "font-semibold text-negative" : "text-ink-muted"}`}
                      >
                        {status === "overdue" && "atrasada, "}
                        {status === "today" ? "hoje" : formatShortDate(task.dueAt!)}
                        {task.time && `, ${timeLabel(task.time)}`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
            <Bills userId={userId} />
          </section>
        </div>
      ) : (
        <NoDataState loading={loading} />
      )}
    </>
  );
}
