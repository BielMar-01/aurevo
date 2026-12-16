"use client";

import { Heading } from "@/components/ui";
import { TaskTabs } from "../../tarefas/task-tabs";
import { inArea, reviewOverdue, snoozeOptions, weekReview } from "@aurevo/core";
import { ArrowLeft, ArrowRight, Check, PartyPopper } from "lucide-react";
import { useState } from "react";
import { AreaChips } from "@/components/area-chips";
import { PageHeader, NoDataState } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import { useLocalValue } from "@/lib/local-value";
import { enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { useArea } from "@/lib/use-area";
import { formatShortDate } from "../../hoje/format";
import { SyncBanner } from "../../hoje/sync-banner";
import { paceText } from "../week-screen";

export const REVIEW_KEY = "aurevo-revisao";
const STEPS = ["Sua semana", "O que ficou", "Suas metas", "A semana que vem"] as const;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Quatro passos curtos: o que deu certo, o que ficou para trás, as metas e o que vem. Tudo do aparelho, funciona sem internet. */
export function ReviewScreen({ userId }: { userId: string }) {
  const { view, today, loading, banner } = useOfflineData(userId);
  const [area] = useArea();
  const [step, setStep] = useState(0);
  const [, setLast] = useLocalValue(REVIEW_KEY);
  const [finished, setFinished] = useState(false);
  // O que foi resolvido na hora some da lista sem esperar a sincronização.
  const [handled, setHandled] = useState<Record<string, string>>({});

  const scoped = view && { ...view, tasks: inArea(view.tasks, area), habits: inArea(view.habits, area) };
  const review = scoped && weekReview(scoped, today, userId);
  const late = scoped ? reviewOverdue(scoped.tasks, today, userId) : [];

  function resolve(id: string, label: string, run: () => Promise<boolean>) {
    void run().then((ok) => ok && setHandled((current) => ({ ...current, [id]: label })));
  }

  if (!review) {
    return (
      <>
      <TaskTabs current="/resumo/revisao" />
        <PageHeader title="Revisão da semana" />
        <SyncBanner {...banner} />
        <NoDataState loading={loading} />
      </>
    );
  }

  if (finished) {
    return (
      <>
      <TaskTabs current="/resumo/revisao" />
        <PageHeader title="Revisão da semana" />
        <div className="mx-auto max-w-2xl">
          <section className="sticky-note text-center">
            <PartyPopper aria-hidden className="mx-auto size-10" />
            <h2 className="mt-2 font-display text-2xl font-semibold">Semana revisada</h2>
            <p className="font-display text-lg">Agora é só tocar a semana. Boa!</p>
          </section>
          <a href="/hoje" className="button-primary mt-4 w-full">Ir para Hoje</a>
        </div>
      </>
    );
  }

  const open = late.filter((task) => !handled[task.id]);
  const resolved = Object.keys(handled).length;
  const habitMarks = review.habits.reduce((sum, entry) => sum + entry.days, 0);

  return (
    <>
      <TaskTabs current="/resumo/revisao" />
      <PageHeader title="Revisão da semana" />
      <SyncBanner {...banner} />
      <div className="mx-auto max-w-2xl">
        <AreaChips />
        <ol aria-label="Passos" className="mb-4 flex gap-1.5">
          {STEPS.map((name, index) => (
            <li
              key={name}
              aria-current={index === step ? "step" : undefined}
              className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-brand" : "bg-surface-300"}`}
            >
              <span className="sr-only">{`Passo ${index + 1}: ${name}`}</span>
            </li>
          ))}
        </ol>
        <Heading level={2}>
          <span className="text-ink-muted">{step + 1} de {STEPS.length} · </span>
          {STEPS[step]}
        </Heading>

        {step === 0 && (
          <section className="mt-3 flex flex-col gap-3">
            <p className="sticky-note font-display text-lg">
              {plural(review.done.length, "tarefa feita", "tarefas feitas")}, {plural(habitMarks, "marcação de hábito", "marcações de hábitos")}
              {review.workouts.count > 0 ? ` e ${plural(review.workouts.count, "treino", "treinos")}` : ""} desde {shortDay(review.from)}.
            </p>
            {review.done.length === 0 && habitMarks === 0 ? (
              <p className="card text-ink-muted">Semana tranquila. A próxima é uma folha em branco.</p>
            ) : (
              <ul aria-label="Destaques" className="card ruled">
                {review.done.slice(0, 5).map((task) => (
                  <li key={task.id} className="py-2">
                    {task.title}
                    <span className="block text-[0.8125rem] text-ink-muted">{formatShortDate(task.doneAt!)}</span>
                  </li>
                ))}
                {review.habits.slice(0, 3).map(({ habit, days }) => (
                  <li key={habit.id} className="flex justify-between py-2">
                    <span>{habit.title}</span>
                    <span className="text-ink-muted">{days} de 7 dias</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {step === 1 && (
          <section className="mt-3 flex flex-col gap-3">
            {late.length === 0 ? (
              <p className="card text-ink-muted">Nada atrasado. Tudo em dia!</p>
            ) : open.length === 0 ? (
              <p role="status" className="sticky-note font-display text-lg">Tudo resolvido: {plural(resolved, "tarefa", "tarefas")}.</p>
            ) : (
              <>
                <p className="text-ink-muted">Para cada uma: faça, mude a data ou deixe como está.</p>
                <ul aria-label="Tarefas atrasadas" className="flex flex-col gap-3">
                  {open.slice(0, 8).map((task) => (
                    <li key={task.id} className="card">
                      <p className="font-semibold break-words">{task.title}</p>
                      <p className="text-[0.8125rem] text-negative">venceu {formatShortDate(task.dueAt!)}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="button-primary"
                          onClick={() =>
                            resolve(task.id, "feita", () =>
                              enqueue({
                                id: crypto.randomUUID(),
                                itemId: task.id,
                                type: "setDone",
                                doneAt: new Date().toISOString(),
                                ...(task.repeat ? { nextId: crypto.randomUUID() } : {}),
                              }),
                            )
                          }
                        >
                          <Check aria-hidden className="size-4" /> Já fiz
                        </button>
                        {snoozeOptions(today).map((option) => (
                          <button
                            key={option.day}
                            type="button"
                            className="button-ghost"
                            onClick={() =>
                              resolve(task.id, option.label, () =>
                                enqueue({ id: crypto.randomUUID(), itemId: task.id, type: "setDue", day: option.day }),
                              )
                            }
                          >
                            {option.label}
                          </button>
                        ))}
                        <button type="button" className="button-ghost" onClick={() => setHandled((current) => ({ ...current, [task.id]: "deixada" }))}>
                          Deixar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                {open.length > 8 && <p className="text-[0.8125rem] text-ink-muted">Mais {open.length - 8} em Tarefas, depois que estas acabarem.</p>}
              </>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="mt-3 flex flex-col gap-3">
            {review.goals.length === 0 ? (
              <p className="card text-ink-muted">Nenhuma meta em andamento. Crie uma em Hábitos quando quiser.</p>
            ) : (
              <ul aria-label="Metas" className="card ruled">
                {review.goals.map((goal) => (
                  <li key={goal.habit.id} className="py-2">
                    <p className="font-semibold break-words">{goal.habit.title}</p>
                    <p className="text-[0.8125rem] text-ink-muted">{paceText(goal)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {step === 3 && (
          <section className="mt-3 flex flex-col gap-3">
            {review.upcoming.filter((task) => !late.some((l) => l.id === task.id)).length === 0 ? (
              <p className="card text-ink-muted">Nada marcado para os próximos 7 dias. Que tal planejar uma coisa importante?</p>
            ) : (
              <ul aria-label="Próximos 7 dias" className="card ruled">
                {review.upcoming
                  .filter((task) => !late.some((l) => l.id === task.id))
                  .slice(0, 10)
                  .map((task) => (
                    <li key={task.id} className="flex justify-between gap-3 py-2">
                      <span className="break-words">{task.title}</span>
                      <span className="shrink-0 text-ink-muted">{formatShortDate(task.dueAt!)}</span>
                    </li>
                  ))}
              </ul>
            )}
            <a href="/tarefas" className="button-ghost self-start">Adicionar ou ajustar em Tarefas</a>
          </section>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          <button type="button" className="button-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <ArrowLeft aria-hidden className="size-4" /> Voltar
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" className="button-primary" onClick={() => setStep(step + 1)}>
              Próximo <ArrowRight aria-hidden className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                setLast(today);
                setFinished(true);
              }}
            >
              <Check aria-hidden className="size-4" /> Concluir revisão
            </button>
          )}
        </div>
      </div>
    </>
  );
}
