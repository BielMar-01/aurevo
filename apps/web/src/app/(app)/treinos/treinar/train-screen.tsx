"use client";

import {
  SHARED_SPACES,
  SHEET_LIMITS,
  repeatWorkout,
  startWorkout,
  TIMER_KINDS,
  type SavedWorkout,
  type TimerConfig,
  type TimerKind,
  type WorkoutData,
} from "@aurevo/core";
import { useState, useSyncExternalStore } from "react";
import { DetailRow, Facts } from "@/components/detail-row";
import { ModalButton, useModal } from "@/components/modal";
import { ShareButton } from "@/components/share-button";
import { EmptyState, PageHeader } from "@/components/page-header";
import { primeAlarm } from "@/lib/alarm";
import { changeWorkout, enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { formatSavedAt } from "../../hoje/format";
import { SyncBanner } from "../../hoje/sync-banner";
import { workoutFacts, workoutSummary } from "../log-text";
import { WorkoutTabs } from "../workout-tabs";
import { ActiveWorkoutView } from "./active-workout";
import { EditWorkout } from "./edit-workout";
import { TimerSetup } from "./timer-setup";
import { TimerView } from "./timer-view";

const never = () => () => {};
/** A ficha pedida no endereço (?ficha=), lida só no aparelho. */
const askedPlan = () => new URLSearchParams(window.location.search).get("ficha");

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

/** Começa um treino novo igual a um treino já feito (RN-204). */
function RepeatWorkout({ workout }: { workout: SavedWorkout }) {
  const modal = useModal();
  const [starting, setStarting] = useState(false);
  if (workout.timer) return null;
  return (
    <button
      type="button"
      className="button-primary self-start"
      disabled={starting}
      onClick={async () => {
        if (starting) return;
        setStarting(true);
        primeAlarm();
        const next = repeatWorkout(workout, Date.now(), () => crypto.randomUUID());
        if (!next) return setStarting(false);
        modal?.close();
        // Se outra aba já começou um treino, ele fica.
        if (!(await changeWorkout((current) => current ?? next))) return setStarting(false);
        window.scrollTo({ top: 0 });
      }}
    >
      Treinar de novo
    </button>
  );
}

function Recent({ workouts, waiting }: { workouts: SavedWorkout[]; waiting: Set<string> }) {
  return (
    <section className="card mb-4 py-3">
      <h2 className="font-display text-2xl font-semibold">Últimos treinos</h2>
      <p className="text-[0.8125rem] text-ink-muted">
        Só você vê.{" "}
        {/* Navegação completa: o histórico inteiro precisa de internet. */}
        <a href="/treinos/evolucao" className="font-semibold text-brand">
          Ver histórico completo
        </a>
      </p>
      <ul aria-label="Últimos treinos" className="ruled">
        {workouts.map((workout) => (
          <li key={workout.id} className="py-2">
            <DetailRow
              title={workout.name}
              summary={
                <span className="block min-w-0">
                  <span className="block font-semibold break-words">{workout.name}</span>
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {formatSavedAt(workout.startedAt)} · {workoutSummary(workout)}
                    {waiting.has(workout.id) && " · aguardando envio"}
                  </span>
                </span>
              }
            >
              <Facts items={workoutFacts(workout)} />
              <RepeatWorkout workout={workout} />
              <EditWorkout workout={workout} />
              <ShareButton label="Compartilhar o treino" card={shareCardOf(workout)} />
              <RemoveWorkout workout={workout} />
            </DetailRow>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** O cartão de compartilhar de um treino de séries; um treino por tempo não tem séries. */
const shareCardOf = (workout: SavedWorkout) => ({
  kind: "workout" as const,
  name: workout.name,
  minutes: Math.max(1, Math.round(workout.seconds / 60)),
  sets: workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0),
});

type Plan = WorkoutData["plans"][number];

/** Com a hora do toque. */
const beginNow = (plan: Plan | null, data: WorkoutData) =>
  startWorkout(plan, data.last, Date.now(), () => crypto.randomUUID());

function Choose({ data, wanted }: { data: WorkoutData; wanted: string | null }) {
  const [starting, setStarting] = useState(false);
  // A ficha pedida vem primeiro.
  // As fichas mãe não treinam: o que treina são as subfichas, escritas como "Mãe · Sub".
  const names = new Map(data.plans.map((plan) => [plan.id, plan.name]));
  const label = (plan: Plan) => (plan.parentId && names.get(plan.parentId) ? `${names.get(plan.parentId)} · ${plan.name}` : plan.name);
  const plans = data.plans
    .filter((plan) => !plan.group)
    .sort(
      (a, b) =>
        Number(b.id === wanted) - Number(a.id === wanted) || label(a).localeCompare(label(b), "pt-BR"),
    );

  async function start(plan: Plan | null) {
    if (starting) return;
    setStarting(true);
    primeAlarm();
    // O treino leva o nome completo ("Mãe · Sub"), cortado no limite do nome de uma ficha.
    const next = beginNow(plan && { ...plan, name: label(plan).slice(0, SHEET_LIMITS.name) }, data);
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
              <span className="block font-semibold break-words">{label(plan)}</span>
              <span className="block text-[0.8125rem] text-ink-muted">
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
                aria-label={`Começar: ${label(plan)}`}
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
      <p className="text-[0.8125rem] text-ink-muted">HIIT, lutas, corrida e cross.</p>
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
              photos={data?.photos}
              onFinished={finishedNow}
            />
          </>
        ) : data ? (
          <>
            {finished && (
              <section role="status" className="sticky-note mb-4">
                <h2 className="font-display text-2xl font-semibold">Treino guardado</h2>
                <p className="font-display text-lg break-words">
                  {finished.name}: {workoutSummary(finished)}
                </p>
                <ShareButton label="Compartilhar o treino" card={shareCardOf(finished)} />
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
