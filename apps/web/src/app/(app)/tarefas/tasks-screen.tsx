"use client";

import { defaultSpace, splitTasks, visibleTasks } from "@aurevo/core";
import { EmptyState, PageHeader } from "@/components/page-header";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { TaskList } from "../hoje/task-list";
import { TaskTabs } from "./task-tabs";

/** As coisas do dia a dia. Lê do aparelho, como as outras telas offline. */
export function TasksScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, banner } = useOfflineData(userId);
  const tasks = view && splitTasks(visibleTasks(view.tasks, today), today);

  return (
    <>
      <PageHeader title="Tarefas" />
      <TaskTabs current="/tarefas" />
      <SyncBanner {...banner} />
      {view && tasks ? (
        <div className="mx-auto max-w-2xl">
          <TaskList
            tasks={tasks.now}
            later={tasks.later}
            waiting={waiting}
            spaces={sharedSpacesIn(view)}
            people={{ couple: view.couple?.people, family: view.family?.people }}
            userId={userId}
            initial={defaultSpace(view)}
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
