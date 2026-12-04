"use client";

import {
  formatBRL,
  goalDaysLeft,
  goalDeadlineText,
  goalProgress,
  inArea,
  MAX_GOAL_TITLE,
  MAX_GOAL_WHY,
} from "@aurevo/core";
import { AreaChips, WorkBadge } from "@/components/area-chips";
import { ShareButton } from "@/components/share-button";
import { useArea } from "@/lib/use-area";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { Field, SelectField } from "@/components/fields";
import { EmptyState } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import type { Candidate, GoalRow } from "@/lib/server/goals";
import { addSaved, createGoal, deleteGoal, linkItem, setGoalDone, unlinkItem } from "./actions";
import { useState, useTransition } from "react";

function DoneButton({ id, done }: { id: string; done: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => void (await setGoalDone(id, !done)))} className="min-h-11 rounded-md bg-surface-300 px-4 font-semibold">
      {done ? "Reabrir a meta" : "Concluir a meta"}
    </button>
  );
}

function Unlink({ goal, item, title }: { goal: string; item: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-label={`Tirar ${title} da meta`} onClick={() => start(async () => void (await unlinkItem(goal, item)))} className="min-h-11 px-2 text-[0.8125rem] font-semibold text-ink-muted underline">
      Tirar
    </button>
  );
}

function Goal({ goal, candidates, today }: { goal: GoalRow; candidates: Candidate[]; today: string }) {
  const progress = goalProgress(goal.items, { targetCents: goal.moneyTargetCents, savedCents: goal.moneySavedCents });
  const left = goalDaysLeft(goal.targetDay, today);
  const free = candidates.filter((c) => !goal.items.some((i) => i.id === c.id));
  return (
    <section aria-label={goal.title} className={`card mb-4 py-3 ${goal.done ? "opacity-80" : ""}`}>
      <h2 className="font-display text-2xl font-semibold break-words">
        {goal.title}
        {goal.area === "work" && (
          <span className="ml-2 align-middle">
            <WorkBadge />
          </span>
        )}
        {goal.done && <span className="ml-2 text-[0.8125rem] font-semibold text-positive">Concluída</span>}
      </h2>
      {goal.why && <p className="text-ink-muted break-words">{goal.why}</p>}
      {goal.done && <ShareButton label="Compartilhar a conquista" card={{ kind: "goal", title: goal.title }} />}
      <p className="text-[0.8125rem] text-ink-muted">
        {goal.targetDay ? `${shortDay(goal.targetDay)} · ${goalDeadlineText(left)}` : "Sem data"}
      </p>
      {progress.percent !== null && (
        <div className="mt-2">
          <div role="progressbar" aria-label={`Andamento de ${goal.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} className="h-3 overflow-hidden rounded-full bg-surface-300">
            <div className="h-full bg-brand" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="mt-1 font-semibold">{progress.percent}%</p>
        </div>
      )}
      {goal.moneyTargetCents !== null && (
        <p className="mt-1">
          Guardado: <strong>{formatBRL(goal.moneySavedCents)}</strong> de {formatBRL(goal.moneyTargetCents)}
        </p>
      )}
      {progress.tasksTotal > 0 && (
        <p className="text-[0.8125rem] text-ink-muted">
          {progress.tasksDone} de {progress.tasksTotal} {progress.tasksTotal === 1 ? "tarefa" : "tarefas"}
          {progress.habits > 0 && ` · ${progress.habits} ${progress.habits === 1 ? "hábito" : "hábitos"}`}
        </p>
      )}
      {goal.items.length > 0 && (
        <ul className="ruled mt-2">
          {goal.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 py-1">
              <span className="min-w-0 break-words">
                {item.kind === "task" ? (item.done ? "✓ " : "○ ") : "↻ "}
                {item.title}
              </span>
              <Unlink goal={goal.id} item={item.id} title={item.title} />
            </li>
          ))}
        </ul>
      )}
      {!goal.done && free.length > 0 && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Ligar uma tarefa ou hábito</summary>
          <ActionForm action={linkItem.bind(null, goal.id)} submitLabel="Ligar à meta" successMessage={null}>
            <SelectField label="O que ligar" name="item" options={free.map((c) => ({ value: c.id, label: `${c.kind === "task" ? "Tarefa" : "Hábito"}: ${c.title}` }))} />
          </ActionForm>
        </details>
      )}
      {!goal.done && goal.moneyTargetCents !== null && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Guardei mais dinheiro</summary>
          <ActionForm action={addSaved.bind(null, goal.id)} submitLabel="Somar" successMessage="Valor somado.">
            <Field label="Quanto (R$)" name="amount" inputMode="decimal" placeholder="250,00" autoComplete="off" required />
          </ActionForm>
        </details>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <DoneButton id={goal.id} done={goal.done} />
        <ConfirmDeleteButton action={() => deleteGoal(goal.id)} label={`Excluir a meta ${goal.title}`} question="Excluir esta meta? As tarefas e os hábitos ligados continuam como estão." text="Excluir" />
      </div>
    </section>
  );
}

/** Metas de vida: juntam tarefas, hábitos e, se quiser, um valor a juntar. Só da própria pessoa. */
export function GoalsScreen({ goals, candidates, today }: { goals: GoalRow[]; candidates: Candidate[]; today: string }) {
  const [showDone, setShowDone] = useState(false);
  const [area] = useArea();
  const shown = inArea(goals, area);
  const open = shown.filter((g) => !g.done);
  const done = shown.filter((g) => g.done);
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-4 text-[0.8125rem] text-ink-muted">
        Uma meta junta o que você já faz (tarefas e hábitos) e, se quiser, um valor a guardar. Só você vê.
      </p>
      {goals.length > 0 && <AreaChips />}
      {open.length === 0 ? (
        <EmptyState>Nenhuma meta em andamento. Crie a primeira abaixo, como “Viajar em julho”.</EmptyState>
      ) : (
        open.map((g) => <Goal key={g.id} goal={g} candidates={candidates} today={today} />)
      )}
      <section aria-label="Nova meta" className="card mb-4 py-3">
        <h2 className="font-display text-2xl font-semibold">Nova meta</h2>
        <ActionForm action={createGoal} submitLabel="Criar a meta" successMessage="Meta criada.">
          <Field label="Nome da meta" name="title" maxLength={MAX_GOAL_TITLE} placeholder="Viajar em julho" autoComplete="off" required />
          <Field label="Por que importa (opcional)" name="why" maxLength={MAX_GOAL_WHY} autoComplete="off" />
          <Field label="Até quando (opcional)" name="day" type="date" min={today} />
          <SelectField label="Área" name="area" options={[{ value: "", label: "Pessoal" }, { value: "work", label: "Trabalho" }]} />
          <Field label="Valor a juntar, em R$ (opcional)" name="money" inputMode="decimal" placeholder="5.000,00" autoComplete="off" />
        </ActionForm>
      </section>
      {done.length > 0 && (
        <>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone(!showDone)} className="mb-3 min-h-11 font-semibold underline">
            {showDone ? "Esconder as concluídas" : `Ver as concluídas (${done.length})`}
          </button>
          {showDone && done.map((g) => <Goal key={g.id} goal={g} candidates={[]} today={today} />)}
        </>
      )}
    </div>
  );
}
