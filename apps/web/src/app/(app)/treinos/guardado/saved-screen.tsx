"use client";

import { Heading } from "@/components/ui";
import {
  CATALOG,
  entrySummary,
  exercisePhotoSrc,
  familyOf,
  MUSCLES,
  SHARED_SPACES,
  variationsOf,
  withPhotos,
  type Exercise,
  type WorkoutData,
} from "@aurevo/core";
import { ChevronLeft, ChevronRight, FolderOpen, Play } from "lucide-react";
import { useSyncExternalStore } from "react";
import { EmptyState, NoDataState, PageHeader } from "@/components/page-header";
import { MuscleFigure } from "@/components/muscle-figure";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { formatSavedAt } from "../../hoje/format";
import { SyncBanner } from "../../hoje/sync-banner";
import { ExerciseTags, useExerciseFilter } from "../exercise-filter";
import { ExerciseHowTo } from "../exercise-guide";
import { parseQuery, savedHref } from "./query";
import { WorkoutTabs } from "../workout-tabs";

const never = () => () => {};
const readQuery = () => window.location.search;

type Plans = WorkoutData["plans"];

const here = savedHref;

function Notice({ savedAt }: { savedAt: string | null }) {
  return (
    <p className="mb-3 rounded-md bg-info-soft p-3 text-[0.8125rem] text-info">
      Você está vendo o que está guardado neste aparelho{savedAt ? `, de ${formatSavedAt(savedAt)}` : ""}. Para
      criar ou mudar fichas e exercícios, conecte-se.
    </p>
  );
}

function PlanList({ plans }: { plans: Plans }) {
  const top = plans.filter((plan) => !plan.parentId);
  if (top.length === 0) return <EmptyState>Nenhuma ficha guardada neste aparelho.</EmptyState>;
  return (
    <section className="card py-3">
      <Heading level={2}>Fichas</Heading>
      <ul aria-label="Fichas" className="ruled">
        {top.map((plan) => {
          const children = plans.filter((child) => child.parentId === plan.id).length;
          return (
            <li key={plan.id}>
              <a href={here({ ficha: plan.id })} className="flex min-h-14 items-center gap-3 py-2">
                {plan.group && <FolderOpen aria-hidden className="size-6 shrink-0 text-brand" />}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{plan.name}</span>
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {plan.group
                      ? children === 0
                        ? "Sem subfichas"
                        : `${children} ${children === 1 ? "subficha" : "subfichas"}`
                      : `${plan.entries.length} ${plan.entries.length === 1 ? "exercício" : "exercícios"}`}
                    {plan.space && ` · ${SHARED_SPACES[plan.space]}`}
                    {plan.author && ` · de ${plan.author}`}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PlanView({ plan, plans, custom, photos }: { plan: Plans[number]; plans: Plans; custom: WorkoutData["custom"]; photos: string[] }) {
  const parent = plan.parentId ? plans.find((other) => other.id === plan.parentId) : undefined;
  const children = plan.group ? plans.filter((other) => other.parentId === plan.id) : [];
  return (
    <>
      <a
        href={parent ? here({ ficha: parent.id }) : here({})}
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand"
      >
        <ChevronLeft aria-hidden className="size-5" />
        {parent ? parent.name : "Fichas"}
      </a>
      <h2 className="font-display text-[30px] leading-9 font-semibold break-words">{plan.name}</h2>
      <p className="mb-3 text-[0.8125rem] text-ink-muted">
        {plan.group ? "Ficha mãe · " : parent ? `Subficha de ${parent.name} · ` : ""}
        {plan.author
          ? `De ${plan.author}${plan.space ? ` · ${SHARED_SPACES[plan.space]}` : ""}`
          : plan.space
            ? `Compartilhada com ${SHARED_SPACES[plan.space]}`
            : "Só você"}
      </p>
      {plan.group ? (
        <ul aria-label={`Subfichas de ${plan.name}`} className="card ruled py-1">
          {children.length === 0 && <li className="py-3 text-ink-muted">Nenhuma subficha guardada.</li>}
          {children.map((child) => (
            <li key={child.id}>
              <a href={here({ ficha: child.id })} className="flex min-h-14 items-center gap-3 py-2">
                <span className="min-w-0 flex-1 font-semibold break-words">{child.name}</span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {/* Navegação completa: treinar funciona sem internet. */}
          <a href={`/treinos/treinar?ficha=${plan.id}`} className="button-primary mb-3 inline-flex items-center gap-2">
            <Play aria-hidden className="size-5" />
            Treinar esta ficha
          </a>
          {plan.entries.length === 0 ? (
            <EmptyState>Sem exercícios ainda.</EmptyState>
          ) : (
            <ol aria-label="Exercícios da ficha" className="card ruled py-1">
              {plan.entries.map((entry) => (
                <li key={entry.id} className="py-3">
                  <p className="font-semibold break-words">{entry.name}</p>
                  <p className="text-[0.8125rem] text-ink-muted">{entrySummary(entry)}</p>
                  <details className="mt-1">
                    <summary className="flex min-h-11 cursor-pointer items-center text-[0.8125rem] font-semibold text-brand">
                      Como fazer
                    </summary>
                    <ExerciseHowTo
                      id={entry.exercise}
                      description={custom.find((c) => c.id === entry.exercise)?.description}
                      photo={photos.includes(entry.exercise) ? exercisePhotoSrc(entry.exercise) : undefined}
                    />
                  </details>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </>
  );
}

function ExerciseList({ all }: { all: Exercise[] }) {
  const { found, controls } = useExerciseFilter(all);
  return (
    <section className="card py-3">
      <Heading level={2}>Exercícios</Heading>
      <div className="mt-2">{controls}</div>
      <ul aria-label="Exercícios" className="ruled mt-2">
        {found.slice(0, 80).map((exercise) => (
          <li key={exercise.id}>
            <a href={here({ aba: "exercicios", exercicio: exercise.id })} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">{exercise.name}</span>
                <ExerciseTags exercise={exercise} />
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
            </a>
          </li>
        ))}
      </ul>
      {found.length > 80 && (
        <p className="text-[0.8125rem] text-ink-muted">Mostrando 80 de {found.length}. Busque para achar os outros.</p>
      )}
    </section>
  );
}

function ExerciseView({ exercise, all }: { exercise: Exercise; all: Exercise[] }) {
  const family = familyOf(exercise.id);
  const variations = variationsOf(exercise.id)
    .map((id) => all.find((other) => other.id === id))
    .filter((other): other is Exercise => Boolean(other));
  return (
    <>
      <a href={here({ aba: "exercicios" })} className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand">
        <ChevronLeft aria-hidden className="size-5" />
        Exercícios
      </a>
      <h2 className="font-display text-[30px] leading-9 font-semibold break-words">{exercise.name}</h2>
      <div className="mb-3">
        <ExerciseTags exercise={exercise} />
      </div>
      <div className="card flex flex-col gap-3">
        <MuscleFigure muscles={exercise.muscles} className="mx-auto max-w-xs" />
        <ExerciseHowTo id={exercise.id} description={exercise.description} photo={exercise.photo} />
        <p className="text-[0.8125rem] text-ink-muted">
          Trabalha mais: {MUSCLES[exercise.muscles[0]!]}
        </p>
        {family && variations.length > 0 && (
          <section aria-label={`Variações: ${family.label}`}>
            <h3 className="text-[0.8125rem] font-semibold text-ink-muted">Variações ({family.label})</h3>
            <ul className="ruled">
              {variations.map((variation) => (
                <li key={variation.id}>
                  <a
                    href={here({ aba: "exercicios", exercicio: variation.id })}
                    className="flex min-h-11 items-center font-semibold break-words text-brand"
                  >
                    {variation.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/** Fichas e exercícios de leitura, do que está no aparelho. Mudar algo exige internet. */
export function SavedScreen({ userId }: { userId: string }) {
  const { view, loading, banner } = useOfflineData(userId);
  const search = useSyncExternalStore(never, readQuery, () => "");
  const { tab, plan: planId, exercise: exerciseId } = parseQuery(search);
  const data = view?.workouts;
  const all: Exercise[] = withPhotos([
    ...CATALOG,
    ...(data?.custom ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      muscles: [row.muscle],
      modalities: [row.modality],
      custom: true,
      ...(row.description ? { description: row.description } : {}),
    })),
  ], data?.photos);
  const plan = planId ? data?.plans.find((entry) => entry.id === planId) : undefined;
  const exercise = exerciseId ? all.find((entry) => entry.id === exerciseId) : undefined;

  return (
    <>
      <WorkoutTabs current={tab === "exercicios" ? "/treinos/exercicios" : "/treinos"} />
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <div className="mx-auto max-w-2xl">
        <SyncBanner {...banner} />
        {!view ? (
          <NoDataState loading={loading} />
        ) : (
          <>
            <Notice savedAt={banner.local?.savedAt ?? null} />
            {tab === "exercicios" ? (
              exercise ? (
                <ExerciseView exercise={exercise} all={all} />
              ) : (
                <ExerciseList all={all} />
              )
            ) : !data ? (
              <EmptyState>Ainda não há fichas neste aparelho. Conecte-se uma vez para carregar.</EmptyState>
            ) : plan ? (
              <PlanView plan={plan} plans={data.plans} custom={data.custom} photos={data.photos ?? []} />
            ) : (
              <PlanList plans={data.plans} />
            )}
          </>
        )}
      </div>
    </>
  );
}
