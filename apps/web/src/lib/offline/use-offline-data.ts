"use client";

import { applyOperations, todayInSaoPaulo } from "@aurevo/core";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { saveOfflineShell } from "./service-worker";
import { getState, SERVER_STATE, subscribe } from "./store";

/** O que Hoje e Listas mostram: sempre do aparelho, com a fila já aplicada. */
export function useOfflineData(userId: string) {
  const listen = useCallback((listener: () => void) => subscribe(userId, listener), [userId]);
  const { local, status, delivered, catchingUp } = useSyncExternalStore(listen, getState, () => SERVER_STATE);

  const synced = status === "idle";
  useEffect(() => {
    // Só depois de carregar com sucesso: garante uma sessão válida nas telas guardadas.
    if (synced) void saveOfflineShell().catch(() => {});
  }, [synced]);

  const owned = local?.userId === userId ? local : null;
  const view = owned?.data ? applyOperations(owned.data, owned.queue) : null;
  const stuck = status === "syncing" ? catchingUp : !synced;
  const waiting = new Set(stuck ? owned?.queue.map((op) => op.itemId) : []);

  return {
    view,
    waiting,
    today: todayInSaoPaulo(),
    loading: status === "syncing",
    owned,
    banner: { status, local: owned, delivered, catchingUp },
  };
}
