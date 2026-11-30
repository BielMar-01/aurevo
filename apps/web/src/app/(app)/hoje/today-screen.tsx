"use client";

import {
  defaultSpace,
  itemsOfList,
  listTotals,
  LISTS,
  sortHabits,
  splitTasks,
  visibleTasks,
  type ListItem,
  type ListKey,
} from "@aurevo/core";
import { ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/page-header";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { MoneyPanel } from "./money-panel";
import { NotifyPrompt } from "./notify-prompt";
import { SyncBanner } from "./sync-banner";
import { sharedSpacesIn } from "./spaces";
import { habitsForToday, TodayHabits } from "./today-habits";
import { tasksForToday, TodayTasks } from "./today-tasks";
import { HojeHeader } from "./hoje-header";

function ListsLink({ items, created }: { items: ListItem[]; created: number }) {
  const summary = [
    ...(Object.keys(LISTS) as ListKey[]).map(
      (list) => `${LISTS[list]}: ${listTotals(itemsOfList(items, list)).openCount}`,
    ),
    ...(created > 0 ? [`mais ${created} ${created === 1 ? "lista" : "listas"}`] : []),
  ].join(" · ");
  return (
    // Navegação completa: sem rede, o service worker entrega a tela guardada.
    <a href="/listas" className="sticky-note mb-4 flex items-center justify-between gap-3">
      <span>
        <span className="block font-display text-2xl font-semibold">Listas</span>
        <span className="font-display text-lg">{summary}</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </a>
  );
}

/** Lê sempre do aparelho; a rede só atualiza o que está guardado. */
export function TodayScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, owned, banner } = useOfflineData(userId);
  // As repetidas que só vencem depois ficam em Tarefas.
  const tasks = view && splitTasks(visibleTasks(view.tasks, today), today);
  // O que falta hoje: tarefas do dia e hábitos ainda sem marcação.
  const pending =
    view && tasks
      ? tasksForToday(tasks.now, today).filter((task) => !task.doneAt).length +
        habitsForToday(view.habits, today).filter((habit) => !habit.days.includes(today)).length
      : null;

  return (
    <>
      {/* A data só aparece no aparelho: a tela guardada pode ser de outro dia. */}
      <HojeHeader shown={Boolean(owned)} name={view?.firstName} pending={pending} />
      <SyncBanner {...banner} />
      <MoneyPanel userId={userId} />
      <NotifyPrompt used={Boolean(view && (view.tasks.length > 0 || view.habits.length > 0))} />
      {view?.awaitingMissions ? (
        // Navegação completa: aprovar precisa de internet.
        <a href="/espacos/familia/kids" className="card mb-4 flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-2xl font-semibold">Modo Kids</span>
            <span className="text-ink-muted">
              {view.awaitingMissions === 1
                ? "1 missão aguardando a sua aprovação"
                : `${view.awaitingMissions} missões aguardando a sua aprovação`}
            </span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
        </a>
      ) : null}
      {/* Antes das tarefas: no mercado, a lista precisa estar à mão. */}
      {view && <ListsLink items={view.listItems ?? []} created={view.lists?.length ?? 0} />}
      {view && tasks ? (
        <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
          <TodayTasks
            tasks={tasks.now}
            today={today}
            waiting={waiting}
            spaces={sharedSpacesIn(view)}
            people={{ couple: view.couple?.people, family: view.family?.people }}
            userId={userId}
            initial={defaultSpace(view)}
          />
          <TodayHabits
            habits={sortHabits(view.habits)}
            today={today}
            waiting={waiting}
            spaces={sharedSpacesIn(view)}
            initial={defaultSpace(view)}
          />
          {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
          <a href="/resumo" className="card flex items-center justify-between gap-3 lg:col-span-2">
            <span>
              <span className="block font-display text-2xl font-semibold">Resumo da semana</span>
              <span className="text-ink-muted">O que foi feito, as metas e o que vem pela frente.</span>
            </span>
            <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
          </a>
        </div>
      ) : (
        <EmptyState>
          {loading
            ? "Carregando…"
            : "Ainda não há dados neste aparelho. Conecte-se uma vez para carregar."}
        </EmptyState>
      )}
    </>
  );
}
