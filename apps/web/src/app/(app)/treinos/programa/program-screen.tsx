"use client";

import {
  MAX_PROGRAM_WEEKS,
  MAX_PROGRESS_PCT,
  planForDay,
  programAdherence,
  programState,
  sessionsBetween,
  weekLoadPct,
  WEEKDAYS,
  type Program,
} from "@aurevo/core";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { Field } from "@/components/fields";
import { EmptyState } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import { createProgram, deleteProgram } from "./actions";

interface Props {
  programs: Program[];
  plans: { id: string; name: string }[];
  logs: { day: string; planId: string | null }[];
  today: string;
}

const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function Card({ program, names, logs, today }: { program: Program; names: Map<string, string>; logs: Props["logs"]; today: string }) {
  const state = programState(program, today);
  const { planned, done } = programAdherence(program, logs, today);
  const todayPlan = planForDay(program, today);
  const upcoming = state.state === "done" ? [] : sessionsBetween(program, today > program.startDay ? today : program.startDay, addDays(today, 14)).slice(0, 4);
  return (
    <section aria-label={program.name} className="card mb-4 py-3">
      <h2 className="font-display text-2xl font-semibold break-words">{program.name}</h2>
      <p className="text-[0.8125rem] text-ink-muted">
        {state.state === "before" && `Começa em ${shortDay(program.startDay)} (faltam ${state.daysToStart} ${state.daysToStart === 1 ? "dia" : "dias"}).`}
        {state.state === "running" && `Semana ${state.week} de ${state.weeks}.`}
        {state.state === "done" && `Terminou, com ${program.weeks} semanas.`}
      </p>
      {state.state === "running" && (
        <p className="mt-1">
          {weekLoadPct(program, state.week) > 0
            ? `Carga sugerida: +${weekLoadPct(program, state.week)}% sobre a semana 1.`
            : "Carga sugerida: a mesma da última vez."}
        </p>
      )}
      {state.state === "running" && (
        <div className="mt-2">
          {todayPlan ? (
            <a href={`/treinos/treinar?ficha=${todayPlan}`} className="button-primary">
              Treinar hoje: {names.get(todayPlan) ?? "ficha"}
            </a>
          ) : (
            <p className="font-semibold">Hoje é dia de descanso.</p>
          )}
        </div>
      )}
      {planned > 0 && (
        <p className="mt-2">
          Sessões feitas: <strong>{done} de {planned}</strong>
        </p>
      )}
      {upcoming.length > 0 && (
        <ul className="ruled mt-2">
          {upcoming.map((s) => (
            <li key={s.day} className="flex justify-between gap-2 py-1">
              <span>{WEEKDAYS[new Date(`${s.day}T12:00:00Z`).getUTCDay()]}, {shortDay(s.day)}</span>
              <span className="min-w-0 break-words text-right">{names.get(s.planId) ?? "Ficha excluída"}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 border-t border-line pt-3">
        <ConfirmDeleteButton action={() => deleteProgram(program.id)} label={`Excluir o programa ${program.name}`} question="Excluir este programa? Os treinos já feitos continuam guardados." text="Excluir" />
      </div>
    </section>
  );
}

/** Programas de treino: as fichas por dia da semana, durante algumas semanas. */
export function ProgramScreen({ programs, plans, logs, today }: Props) {
  const names = new Map(plans.map((p) => [p.id, p.name]));
  const active = programs.filter((p) => programState(p, today).state !== "done");
  const past = programs.filter((p) => programState(p, today).state === "done");
  return (
    <>
      {programs.length === 0 && <EmptyState>Nenhum programa ainda. Monte o primeiro abaixo com as suas fichas.</EmptyState>}
      {active.map((p) => <Card key={p.id} program={p} names={names} logs={logs} today={today} />)}
      {plans.length === 0 ? (
        <EmptyState>Para montar um programa, crie antes pelo menos uma ficha em Fichas.</EmptyState>
      ) : (
        <section aria-label="Novo programa" className="card mb-4 py-3">
          <h2 className="font-display text-2xl font-semibold">Novo programa</h2>
          <ActionForm action={createProgram} submitLabel="Criar o programa" successMessage="Programa criado.">
            <Field label="Nome do programa" name="name" maxLength={60} placeholder="Força em 4 semanas" autoComplete="off" required />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Semanas (1 a 12)" name="weeks" type="number" min={1} max={MAX_PROGRAM_WEEKS} defaultValue={4} required />
              <Field label={`Aumento por semana (0 a ${MAX_PROGRESS_PCT}%)`} name="progress" type="number" min={0} max={MAX_PROGRESS_PCT} defaultValue={5} required />
            </div>
            <Field label="Começa em" name="start" type="date" defaultValue={today} required />
            <fieldset className="flex flex-col gap-2">
              <legend className="font-semibold">Ficha de cada dia (deixe em branco para descansar)</legend>
              {WEEKDAYS.map((label, day) => (
                <label key={label} className="flex items-center justify-between gap-3">
                  <span className="w-16 font-semibold">{label}</span>
                  <select name={`day${day}`} aria-label={`Ficha de ${label}`} defaultValue="" className="field min-w-0 flex-1">
                    <option value="">Descanso</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </label>
              ))}
            </fieldset>
          </ActionForm>
        </section>
      )}
      {past.length > 0 && (
        <details className="mb-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Programas concluídos ({past.length})</summary>
          {past.map((p) => <Card key={p.id} program={p} names={names} logs={logs} today={today} />)}
        </details>
      )}
    </>
  );
}
