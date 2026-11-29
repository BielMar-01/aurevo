"use client";

import { todayInSaoPaulo, KIDS_QUEUE_DAYS, type KidsOperation, type KidsResponse } from "@aurevo/core";

/** O que o aparelho no modo criança guarda: só o que é daquela criança. */
interface Saved {
  mode: KidsResponse["mode"];
  snapshot: KidsResponse["snapshot"];
  queue: KidsOperation[];
}

/** revoked: o aparelho foi desligado. unavailable: o perfil não está mais disponível. */
export type KidsStatus = "loading" | "idle" | "offline" | "error" | "revoked" | "unavailable";

export interface KidsState {
  saved: Saved | null;
  status: KidsStatus;
  /** Marcações que o servidor recusou desde que a tela abriu. */
  rejected: number;
}

const KEY = "aurevo-kids";
const RETRY_MS = 30_000;
export const KIDS_SERVER_STATE: KidsState = { saved: null, status: "loading", rejected: 0 };

let state = KIDS_SERVER_STATE;
const listeners = new Set<() => void>();
let running: Promise<void> | null = null;
let again = false;

export const getKidsState = () => state;

function publish(patch: Partial<KidsState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

function load(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}

function store(saved: Saved | null) {
  try {
    if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
    else localStorage.removeItem(KEY);
  } catch {
    // Sem espaço no aparelho: a tela continua funcionando enquanto estiver aberta.
  }
  publish({ saved });
}

/** Chamado ao entrar e ao sair do modo criança: um perfil nunca herda o de outro. */
export function clearKidsData() {
  store(null);
  publish({ status: "loading", rejected: 0 });
}

async function runOnce(): Promise<void> {
  if (!navigator.onLine) return publish({ status: "offline" });
  const before = state.saved;
  const oldest = new Date(Date.now() - KIDS_QUEUE_DAYS * 86_400_000);
  const operations = (before?.queue ?? []).filter((op) => op.day >= todayInSaoPaulo(oldest)).slice(0, 50);
  let response: Response;
  try {
    response = await fetch("/api/kids", {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      ...(before && operations.length > 0
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ childId: before.snapshot.childId, operations }),
          }
        : {}),
    });
  } catch {
    return publish({ status: "offline" });
  }
  if (response.status === 410) {
    store(null);
    return publish({ status: "revoked" });
  }
  if (response.status === 401) {
    // A sessão do responsável venceu: só um adulto entra de novo.
    window.location.reload();
    return;
  }
  if (response.status === 409) {
    const { error } = (await response.json()) as { error: string };
    store(null);
    if (error === "other_child") {
      again = true;
      return;
    }
    return publish({ status: "unavailable" });
  }
  if (!response.ok) return publish({ status: "error" });

  const result = (await response.json()) as KidsResponse;
  const current = state.saved;
  const same = current?.snapshot.childId === result.snapshot.childId;
  // Sai da fila o que foi resolvido ou venceu. O que a criança marcou durante o envio fica.
  const done = new Set(result.handled);
  const sent = new Set(operations.map((op) => op.id));
  const expired = new Set((before?.queue ?? []).filter((op) => op.day < todayInSaoPaulo(oldest)).map((op) => op.id));
  const queue = same ? current!.queue.filter((op) => !done.has(op.id) && !expired.has(op.id)) : [];
  store({ mode: result.mode, snapshot: result.snapshot, queue });
  publish({
    // Sobrou algo do que foi enviado: o servidor parou no meio e tenta de novo depois.
    status: queue.some((op) => sent.has(op.id)) ? "error" : "idle",
    rejected: state.rejected + result.rejected + expired.size,
  });
  if (queue.some((op) => !sent.has(op.id))) again = true;
}

/** Uma sincronização por vez. Quem chama no meio espera a mesma. */
export function syncKids(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await runOnce();
      } while (again);
    } catch {
      publish({ status: "error" });
    } finally {
      running = null;
    }
  })();
  return running;
}

export function markMission(missionId: string, done: boolean) {
  const saved = state.saved;
  if (!saved) return;
  const op: KidsOperation = {
    id: crypto.randomUUID(),
    missionId,
    done,
    day: todayInSaoPaulo(),
    markedAt: new Date().toISOString(),
  };
  store({ ...saved, queue: [...saved.queue, op] });
  if (!navigator.onLine) publish({ status: "offline" });
  void syncKids();
}

export function subscribeKids(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) publish({ saved: load(), status: "loading", rejected: 0 });

  const retry = () => void syncKids();
  const wentOffline = () => publish({ status: "offline" });
  const visible = () => document.visibilityState === "visible" && retry();
  window.addEventListener("online", retry);
  window.addEventListener("offline", wentOffline);
  document.addEventListener("visibilitychange", visible);
  const timer = window.setInterval(() => document.visibilityState === "visible" && retry(), RETRY_MS);
  retry();

  return () => {
    listeners.delete(listener);
    window.removeEventListener("online", retry);
    window.removeEventListener("offline", wentOffline);
    document.removeEventListener("visibilitychange", visible);
    window.clearInterval(timer);
  };
}
