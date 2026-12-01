"use client";

import {
  formatClock,
  formatLoad,
  formatSeconds,
  SHARED_SPACES,
  describeTimer,
  formatDistance,
  startWorkout,
  TIMER_KINDS,
  timerSummary,
  workoutTotals,
  type DoneSet,
  type SavedWorkout,
  type TimerConfig,
  type TimerKind,
  type TimerRecord,
  type WorkoutData,
} from "@aurevo/core";
import { useState, useSyncExternalStore } from "react";
import { DetailRow, Facts } from "@/components/detail-row";
import { ModalButton, useModal } from "@/components/modal";
import { EmptyState, PageHeader } from "@/components/page-header";
import { primeAlarm } from "@/lib/alarm";
import { changeWorkout, enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { formatSavedAt } from "../../hoje/format";
import { SyncBanner } from "../../hoje/sync-banner";
import { WorkoutTabs } from "../workout-tabs";
import { ActiveWorkoutView } from "./active-workout";
import { TimerSetup } from "./timer-setup";
import { TimerView } from "./timer-view";

const never = () => () => {};
/** A ficha pedida no endereço (?ficha=), lida só no aparelho. */
const askedPlan = () => new URLSearchParams(window.location.search).get("ficha");

const sets = (n: number) => `${n} ${n === 1 ? "série" : "séries"}`;

const setText = (set: DoneSet) =>
  [
    set.reps !== undefined ? `${set.reps} rep.` : formatSeconds(set.seconds!),
    ...(set.load_g ? [formatLoad(set.load_g)] : []),
  ].join(" com ");

function summary(workout: SavedWorkout) {
  if (workout.timer) return timerSummary(workout.timer, workout.seconds);
  const totals = workoutTotals(workout);
  return [
    formatClock(workout.seconds),
    sets(totals.sets),
    ...(totals.volumeGrams > 0 ? [`volume ${formatLoad(totals.volumeGrams)}`] : []),
  ].join(" · ");
}

/** O que um treino por tempo tinha e o que foi feito. */
function timerFacts({ config, result }: TimerRecord, seconds: number): [string, React.ReactNode][] {
  return [
    ["Modelo", describeTimer(config)],
    ["O que fazer", "note" in config && config.note],
    ["Resultado", timerSummary({ config, result }, seconds)],
    ["Tempo em esforço", formatClock(result.work_s)],
    ["Distância", result.distance_m !== undefined && formatDistance(result.distance_m)],
    ["Cada tiro", result.splits?.map(formatClock).join(", ")],
    ["Até o fim", result.completed ? "Sim" : "Não, foi encerrado antes"],
  ];
}

function RemoveWorkout({ workout }: { workout: SavedWorkout }) {
  const modal = useModal();
  return (
    <button
      type="button"
      className="button-ghost self-start"
      onClick={() => {
        if (!window.confirm("Excluir este treino do histórico? Não dá para desfazer.")) return;
        void enqueue({ id: crypto.randomUUID(), itemId: workout.id, type: "deleteWorkout" });
        modal?.close();
      }}
    >
      Excluir treino
    </button>
  );
}

function Recent({ workouts, waiting }: { workouts: SavedWorkout[]; waiting: Set<string> }) {
  return (
    <section className="card mb-4 py-3">
      <h2 className="font-display text-2xl font-semibold">Últimos treinos</h2>
      <p className="text-[13px] text-ink-muted">Só você vê.</p>
      <ul aria-label="Últimos treinos" className="ruled">
        {workouts.map((workout) => (
          <li key={workout.id} className="py-2">
            <DetailRow
              title={workout.name}
              summary={
                <span className="block min-w-0">
                  <span className="block font-semibold break-words">{workout.name}</span>
                  <span className="block text-[13px] text-ink-muted">
                    {formatSavedAt(workout.startedAt)} · {summary(workout)}
                    {waiting.has(workout.id) && " · aguardando envio"}
                  </span>
                </span>
              }
            >
              <Facts
                items={
                  workout.timer
                    ? timerFacts(workout.timer, workout.seconds)
                    : workout.exercises.map((exercise) => [
                        exercise.name,
                        exercise.sets.map(setText).join(", "),
                      ])
                }
              />
              <RemoveWorkout workout={workout} />
            </DetailRow>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Plan = WorkoutData["plans"][number];

/** Com a hora do toque. */
const beginNow = (plan: Plan | null, data: WorkoutData) =>
  startWorkout(plan, data.last, Date.now(), () => crypto.randomUUID());

function Choose({ data, wanted }: { data: WorkoutData; wanted: string | null }) {
  const [starting, setStarting] = useState(false);
  // A ficha pedida vem primeiro.
  const plans = [...data.plans].sort((a, b) => Number(b.id === wanted) - Number(a.id === wanted));

  async function start(plan: Plan | null) {
    if (starting) return;
    setStarting(true);
    primeAlarm();
    const next = beginNow(plan, data);
    // Se outra aba já começou um treino, ele fica.
    if (!(await changeWorkout((current) => current ?? next))) setStarting(false);
    window.scrollTo({ top: 0 });
  }

  return (
    <section className="card mb-4 py-3">
      <h2 className="font-display text-2xl font-semibold">Começar um treino</h2>
      {wanted && !plans.some((plan) => plan.id === wanted) && (
        <p className="text-ink-muted">A ficha pedida ainda não está neste aparelho.</p>
      )}
      {plans.length === 0 && (
        <p className="text-ink-muted">
          Você ainda não tem fichas. Crie uma em Fichas, ou comece um treino livre.
        </p>
      )}
      <ul aria-label="Fichas para treinar" className="ruled mt-2">
        {plans.map((plan) => (
          <li key={plan.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words">{plan.name}</span>
              <span className="block text-[13px] text-ink-muted">
                {plan.entries.length === 0
                  ? "Sem exercícios ainda"
                  : `${plan.entries.length} ${plan.entries.length === 1 ? "exercício" : "exercícios"}`}
                {plan.space && ` · ${SHARED_SPACES[plan.space]}`}
                {plan.author && ` · de ${plan.author}`}
              </span>
            </span>
            {plan.entries.length > 0 && (
              <button
                type="button"
                aria-label={`Começar: ${plan.name}`}
                disabled={starting}
                onClick={() => void start(plan)}
                className={plan.id === wanted ? "button-primary" : "button-ghost"}
              >
                Começar
              </button>
            )}
          </li>
        ))}
      </ul>
      <button type="button" disabled={starting} onClick={() => void start(null)} className="button-ghost mt-3">
        Começar treino livre
      </button>
    </section>
  );
}

/** Os modelos por tempo: cada um abre a sua configuração. */
function TimerChoices({ saved }: { saved: Partial<Record<TimerKind, TimerConfig>> }) {
  return (
    <section className="card mb-4 py-3">
      <h2 className="font-display text-2xl font-semibold">Treino por tempo</h2>
      <p className="text-[13px] text-ink-muted">HIIT, lutas, corrida e cross.</p>
      <div className="mt-2 grid grid-cols-2 gap-x-2">
        {(Object.keys(TIMER_KINDS) as TimerKind[]).map((kind) => (
          <ModalButton
            key={kind}
            label={TIMER_KINDS[kind].label}
            title={TIMER_KINDS[kind].label}
            variant="ghost"
            className="w-full"
          >
            <TimerSetup kind={kind} saved={saved[kind]} />
          </ModalButton>
        ))}
      </div>
    </section>
  );
}

/** Treinar funciona sem internet: tudo vem do aparelho, e o treino terminado entra na fila. */
export function TrainScreen({ userId }: { userId: string }) {
  const { view, waiting, loading, owned, banner } = useOfflineData(userId);
  const wanted = useSyncExternalStore(never, askedPlan, () => null);
  const [finished, setFinished] = useState<SavedWorkout>();
  const active = owned?.workout;
  const timer = owned?.timer;
  const finishedNow = (saved: SavedWorkout) => {
    setFinished(saved);
    window.scrollTo({ top: 0 });
  };
  const data = view?.workouts;

  return (
    <>
      <PageHeader title="Treinos" />
      <div className="mx-auto max-w-2xl">
        {/* Durante o treino, as abas saem para dar lugar ao que importa. */}
        {!active && !timer && <WorkoutTabs current="/treinos/treinar" />}
        <SyncBanner {...banner} />
        {timer ? (
          <>
            {wanted && (
              <p role="status" className="mb-3 rounded-md bg-info-soft p-3 text-info">
                Há um treino em andamento. Termine ou descarte antes de começar outro.
              </p>
            )}
            <TimerView key={timer.id} timer={timer} onSaved={finishedNow} />
          </>
        ) : active ? (
          <>
            {wanted && active.planId !== wanted && (
              <p role="status" className="mb-3 rounded-md bg-info-soft p-3 text-info">
                Há um treino em andamento. Termine ou descarte antes de começar outro.
              </p>
            )}
            <ActiveWorkoutView
              key={active.id}
              workout={active}
              custom={data?.custom ?? []}
              last={data?.last ?? {}}
              onFinished={finishedNow}
            />
          </>
        ) : data ? (
          <>
            {finished && (
              <section role="status" className="sticky-note mb-4">
                <h2 className="font-display text-2xl font-semibold">Treino guardado</h2>
                <p className="font-display text-lg break-words">
                  {finished.name}: {summary(finished)}
                </p>
              </section>
            )}
            <Choose data={data} wanted={finished ? null : wanted} />
            <TimerChoices saved={owned?.timerConfigs ?? {}} />
            {data.recent.length > 0 && <Recent workouts={data.recent} waiting={waiting} />}
          </>
        ) : (
          <EmptyState>
            {loading
              ? "Carregando…"
              : "Os treinos ainda não estão neste aparelho. Conecte-se uma vez para carregar."}
          </EmptyState>
        )}
      </div>
    </>
  );
}
