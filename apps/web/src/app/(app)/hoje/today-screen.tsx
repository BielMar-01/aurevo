"use client";

import {
  applyOperations,
  sortHabits,
  todayInSaoPaulo,
  visibleTasks,
} from "@aurevo/core";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { saveOfflineShell } from "@/lib/offline/service-worker";
import { getState, SERVER_STATE, subscribe } from "@/lib/offline/store";
import { HabitList } from "./habit-list";
import { MoneyPanel } from "./money-panel";
import { SyncBanner } from "./sync-banner";
import { TaskList } from "./task-list";
import { formatToday } from "./format";

/** Lê sempre do aparelho; a rede só atualiza o que está guardado. */
export function TodayScreen({ userId }: { userId: string }) {
  const listen = useCallback((listener: () => void) => subscribe(userId, listener), [userId]);
  const { local, status, delivered, catchingUp } = useSyncExternalStore(listen, getState, () => SERVER_STATE);

  const synced = status === "idle";
  useEffect(() => {
    // Só depois de carregar com sucesso: garante uma sessão válida na tela guardada.
    if (synced) void saveOfflineShell().catch(() => {});
  }, [synced]);

  const owned = local?.userId === userId ? local : null;
  const today = todayInSaoPaulo();
  const view = owned?.data ? applyOperations(owned.data, owned.queue) : null;
  const stuck = status === "syncing" ? catchingUp : !synced;
  const waiting = new Set(stuck ? owned?.queue.map((op) => op.itemId) : []);

  return (
    <>
      {/* A data só aparece no aparelho: a tela guardada pode ser de outro dia. */}
      <PageHeader title="Hoje" aside={owned && formatToday()} />
      <SyncBanner status={status} local={owned} delivered={delivered} catchingUp={catchingUp} />
      <MoneyPanel userId={userId} />
      {view ? (
        <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
          <TaskList tasks={visibleTasks(view.tasks, today)} waiting={waiting} />
          <HabitList habits={sortHabits(view.habits)} today={today} waiting={waiting} />
        </div>
      ) : (
        <EmptyState>
          {status === "syncing"
            ? "Carregando…"
            : "Ainda não há dados neste aparelho. Conecte-se uma vez para carregar."}
        </EmptyState>
      )}
    </>
  );
}
