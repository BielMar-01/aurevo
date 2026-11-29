"use client";

import {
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
import { EmptyState, PageHeader } from "@/components/page-header";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { HabitList } from "./habit-list";
import { MoneyPanel } from "./money-panel";
import { NotifyPrompt } from "./notify-prompt";
import { SyncBanner } from "./sync-banner";
import { sharedSpacesIn } from "./spaces";
import { TaskList } from "./task-list";
import { formatToday } from "./format";

function ListsLink({ items, created }: { items: ListItem[]; created: number }) {
  const summary = [
    ...(Object.keys(LISTS) as ListKey[]).map(
      (list) => `${LISTS[list]}: ${listTotals(itemsOfList(items, list)).openCount}`,
    ),
    ...(created > 0 ? [`mais ${created} ${created === 1 ? "lista" : "listas"}`] : []),
  ].join(" · ");
  return (
    // Navegação completa: sem rede, o service worker entrega a tela guardada.
    <a href="/listas" className="card mb-4 flex items-center justify-between gap-3">
      <span>
        <span className="block font-display text-2xl font-bold">Listas</span>
        <span className="text-ink-muted">{summary}</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
    </a>
  );
}

/** Lê sempre do aparelho; a rede só atualiza o que está guardado. */
export function TodayScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, owned, banner } = useOfflineData(userId);
  const tasks = view && splitTasks(visibleTasks(view.tasks, today), today);

  return (
    <>
      {/* A data só aparece no aparelho: a tela guardada pode ser de outro dia. */}
      <PageHeader title="Hoje" aside={owned && formatToday()} />
      <SyncBanner {...banner} />
      <MoneyPanel userId={userId} />
      <NotifyPrompt used={Boolean(view && (view.tasks.length > 0 || view.habits.length > 0))} />
      {view?.awaitingMissions ? (
        // Navegação completa: aprovar precisa de internet.
        <a href="/espacos/familia/kids" className="card mb-4 flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-2xl font-bold">Modo Kids</span>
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
          <TaskList
            tasks={tasks.now}
            later={tasks.later}
            waiting={waiting}
            spaces={sharedSpacesIn(view)}
            people={{ couple: view.couple?.people, family: view.family?.people }}
            userId={userId}
          />
          <HabitList
            habits={sortHabits(view.habits)}
            today={today}
            waiting={waiting}
            spaces={sharedSpacesIn(view)}
          />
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
