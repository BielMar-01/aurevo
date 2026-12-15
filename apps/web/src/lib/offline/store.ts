"use client";

import {
  applyOperations,
  SYNC_BATCH_SIZE,
  startTimer,
  type ActiveTimer,
  type ActiveWorkout,
  type Operation,
  type SyncResult,
  type TimerConfig,
  type TodayData,
} from "@aurevo/core";
import { peek, transact, type LocalState } from "./db";
import { shouldWatch, WATCH_MS } from "./watch";
import { reportError } from "../report-error";
import { forgetOfflineShell } from "./service-worker";

/**
 * idle: tudo certo. unreachable: sem rede. auth: sessão vencida.
 * error: o servidor falhou. storage: o aparelho não deixa guardar dados.
 */
export type SyncStatus = "idle" | "syncing" | "unreachable" | "auth" | "error" | "storage";

export interface StoreState {
  local: LocalState | null;
  status: SyncStatus;
  /** Quantas ações que estavam esperando foram enviadas na última volta da conexão. */
  delivered: number;
  /** Enviando ações que ficaram paradas por falta de rede ou falha. */
  catchingUp: boolean;
}

const LOCK = "aurevo-sync";
const RETRY_MS = 30_000;
const NOTICE_MS = 8_000;
const EMPTY: TodayData = { tasks: [], habits: [] };
export const SERVER_STATE: StoreState = { local: null, status: "syncing", delivered: 0, catchingUp: false };

let state = SERVER_STATE;
let userId: string | null = null;
let running = false;
let again = false;
/** Havia ações paradas por falta de rede ou falha: vale avisar quando subirem. */
let stalled = false;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function publish(patch: Partial<StoreState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export const getState = () => state;

/** Para quem só precisa saber o que está guardado, sem puxar a sincronização. */
export function watchState(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** O aviso de envio dura alguns segundos: uma nova sincronização sem novidade não o apaga. */
function announce(delivered: number) {
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => publish({ delivered: 0 }), NOTICE_MS);
  publish({ delivered });
}

async function write(change: (current: LocalState | null) => LocalState | null | undefined) {
  const local = await transact(change);
  publish({ local });
  channel?.postMessage("changed");
  return local;
}

const blank = (owner: string): LocalState => ({
  userId: owner,
  data: null,
  savedAt: null,
  queue: [],
  rejected: [],
});

/** Só altera se o aparelho ainda for desta pessoa (outra aba pode ter saído). */
const mine = (change: (local: LocalState) => LocalState) => (current: LocalState | null) =>
  current && current.userId === userId ? change(current) : undefined;

function describe(local: LocalState, op: Operation): string {
  if (op.type === "create") return op.title;
  const data = applyOperations(local.data ?? EMPTY, local.queue);
  const known = [data, local.data ?? EMPTY].flatMap((d) => [
    ...d.tasks,
    ...d.habits,
    ...(d.listItems ?? []),
    ...(d.lists ?? []).map((list) => ({ id: list.id, title: list.name })),
  ]);
  if (op.type === "createList") return op.name;
  if (op.type === "logWorkout") return op.log.name;
  if (op.type === "deleteWorkout") return "a exclusão de um treino";
  return known.find((item) => item.id === op.itemId)?.title ?? "uma alteração";
}

class SyncFailure extends Error {
  constructor(readonly status: SyncStatus | "wrong_user") {
    super(status);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new SyncFailure("unreachable");
  }
  if (response.status === 401) throw new SyncFailure("auth");
  if (response.status === 409) throw new SyncFailure("wrong_user");
  if (!response.ok) throw new SyncFailure("error");
  return response.json() as Promise<T>;
}

/** Envia a fila em lotes e confirma cada lote no aparelho assim que chega a resposta. */
async function flush(owner: string): Promise<number> {
  let sent = 0;
  for (;;) {
    const local = await transact(() => undefined);
    if (!local || local.userId !== owner || local.queue.length === 0) return sent;

    const operations = local.queue.slice(0, SYNC_BATCH_SIZE);
    const { results } = await request<{ results: SyncResult[] }>("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: owner, operations }),
    });

    const outcome = new Map(results.map((result) => [result.id, result.status]));
    await write(
      mine((current) => {
        const applied = current.queue.filter((op) => outcome.get(op.id) === "applied");
        const refused = current.queue.filter((op) => outcome.get(op.id) === "rejected");
        return {
          ...current,
          data: current.data && applyOperations(current.data, applied),
          queue: current.queue.filter((op) => !outcome.has(op.id)),
          rejected: [...current.rejected, ...refused.map((op) => describe(current, op))],
        };
      }),
    );
    sent += results.filter((result) => result.status === "applied").length;
    // O servidor parou no meio: o resto fica para depois.
    if (results.length < operations.length) throw new SyncFailure("error");
  }
}

/** Busca /api/today. Com a etiqueta do que já está guardado, o servidor pode responder 304 (null aqui). */
async function fetchSnapshot(etag: string | null): Promise<{ userId: string; data: TodayData; etag: string | null } | null> {
  let response: Response;
  try {
    response = await fetch("/api/today", {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      ...(etag ? { headers: { "If-None-Match": etag } } : {}),
    });
  } catch {
    throw new SyncFailure("unreachable");
  }
  if (response.status === 304) return null;
  if (response.status === 401) throw new SyncFailure("auth");
  if (response.status === 409) throw new SyncFailure("wrong_user");
  if (!response.ok) throw new SyncFailure("error");
  const body = (await response.json()) as { userId: string; data: TodayData };
  return { ...body, etag: response.headers.get("ETag") };
}

async function runOnce(owner: string) {
  if (!navigator.onLine) {
    stalled ||= Boolean(state.local?.queue.length);
    publish({ status: "unreachable", delivered: 0 });
    return;
  }
  publish({ status: "syncing", catchingUp: stalled });
  try {
    const sent = await flush(owner);
    // Só pede "se mudou" quando há dados guardados e nada foi enviado agora (o que se enviou muda a versão).
    const have = state.local;
    const etag = sent === 0 && have?.userId === owner && have.data ? (have.etag ?? null) : null;
    const snapshot = await fetchSnapshot(etag);
    if (snapshot) {
      if (snapshot.userId !== owner) throw new SyncFailure("wrong_user");
      await write(
        mine((current) => ({
          ...current,
          data: snapshot.data,
          etag: snapshot.etag,
          savedAt: new Date().toISOString(),
        })),
      );
    }
    publish({ status: "idle" });
    if (stalled && sent > 0) announce(sent);
    stalled = false;
  } catch (error) {
    const status = error instanceof SyncFailure ? error.status : "storage";
    if (status === "wrong_user") {
      // A sessão é de outra pessoa: nada deste aparelho pode ser enviado nem mostrado.
      await clearLocalData();
      window.location.reload();
      return;
    }
    stalled ||= Boolean(state.local?.queue.length);
    publish({ status, delivered: 0 });
    // Sem rede e sessão vencida são esperados; o resto é falha.
    if (status === "error" || status === "storage") {
      reportError("sync", status === "error" ? "o servidor falhou ao sincronizar" : "o aparelho não guardou os dados");
    }
  }
}

/** Uma sincronização por vez, também entre abas, para respostas não chegarem fora de ordem. */
export async function sync() {
  const owner = userId;
  if (!owner) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    do {
      again = false;
      await navigator.locks.request(LOCK, () => runOnce(owner));
    } while (again);
  } finally {
    running = false;
  }
}

/** Entra na fila. `also` muda mais alguma coisa na mesma gravação. */
export async function enqueue(op: Operation, also: Partial<LocalState> = {}) {
  try {
    const local = await write(
      mine((current) => ({ ...current, ...also, queue: [...current.queue, op] })),
    );
    // Outra aba saiu ou trocou de conta: nada foi gravado.
    if (!local?.queue.some((queued) => queued.id === op.id)) {
      publish({ status: "auth" });
      return false;
    }
  } catch {
    publish({ status: "storage" });
    return false;
  }
  if (!navigator.onLine) stalled = true;
  publish({ delivered: 0 });
  void sync();
  return true;
}

/**
 * Muda o treino em andamento. A mudança é aplicada sobre o que está gravado, então toques
 * seguidos, ou outra aba, não se atropelam. false: não deu para guardar.
 */
async function changeDevice(change: (local: LocalState) => LocalState) {
  try {
    const local = await write(mine(change));
    if (local?.userId === userId) return local;
    publish({ status: "auth" });
  } catch {
    publish({ status: "storage" });
  }
  return null;
}

export async function changeWorkout(
  change: (workout: ActiveWorkout | null) => ActiveWorkout | null,
) {
  return Boolean(
    await changeDevice((current) => ({ ...current, workout: change(current.workout ?? null) })),
  );
}

export async function changeTimer(change: (timer: ActiveTimer | null) => ActiveTimer | null) {
  return Boolean(
    await changeDevice((current) => ({ ...current, timer: change(current.timer ?? null) })),
  );
}

/** Começa um treino por tempo, se não houver outro em andamento, e guarda os valores usados. */
export async function beginTimer(id: string, config: TimerConfig) {
  const timer = startTimer(id, config, Date.now());
  const local = await changeDevice((current) =>
    current.workout || current.timer
      ? current
      : { ...current, timer, timerConfigs: { ...current.timerConfigs, [config.kind]: config } },
  );
  return local?.timer?.id === id;
}

export async function hasActiveWorkout() {
  const local = await peek("workout", "timer");
  return Boolean(local?.workout || local?.timer);
}

/** Uma escolha do perfil passa a valer já no que está guardado no aparelho. */
export async function rememberProfile(
  patch: Pick<TodayData, "hiddenToday" | "welcomed" | "checklistHidden" | "dayPeriods" | "devotional">,
) {
  try {
    await transact((current) =>
      current?.data ? { ...current, data: { ...current.data, ...patch } } : undefined,
    );
  } catch {
    // Sem armazenamento no aparelho, a escolha chega com a próxima sincronização.
  }
}

export const rememberDayPeriods = (dayPeriods: boolean) => rememberProfile({ dayPeriods });

export const rememberDevotional = (devotional: boolean) => rememberProfile({ devotional });

export const rememberHiddenToday = (hiddenToday: TodayData["hiddenToday"]) =>
  rememberProfile({ hiddenToday });

export async function dismissRejected() {
  await write(mine((current) => ({ ...current, rejected: [] })));
}

/** RN-106: apaga o que está no aparelho, inclusive a tela salva para uso sem rede. */
export async function clearLocalData() {
  await transact(() => null);
  publish({ local: null });
  await forgetOfflineShell();
}

export async function pendingCount() {
  const local = await peek("queue");
  return local?.queue.length ?? 0;
}

async function start(owner: string) {
  userId = owner;
  try {
    const existing = await transact(() => undefined);
    // Dados de outra conta são apagados antes de qualquer coisa aparecer.
    if (existing && existing.userId !== owner) await forgetOfflineShell();
    const local = await write((current) => (current?.userId === owner ? undefined : blank(owner)));
    // App reaberto com ações pendentes: avisa quando elas subirem.
    stalled = Boolean(local?.queue.length);
  } catch {
    publish({ status: "storage" });
    return;
  }
  await sync();
}

/** Liga a loja à tela: carrega o que está no aparelho e tenta sincronizar quando fizer sentido. */
export function subscribe(owner: string, listener: () => void) {
  listeners.add(listener);

  const retry = () => void sync();
  const wentOffline = () => publish({ status: "unreachable" });
  const visible = () => document.visibilityState === "visible" && retry();
  window.addEventListener("online", retry);
  window.addEventListener("offline", wentOffline);
  document.addEventListener("visibilitychange", visible);
  // Reenvio: ações na fila ou uma sincronização que falhou voltam a tentar a cada 30 s.
  const timer = window.setInterval(() => {
    if (state.local?.queue.length || state.status !== "idle") retry();
  }, RETRY_MS);
  // Casal e Família: outras pessoas também mudam as listas, então com a tela aberta pergunta "mudou?"
  // em intervalo curto (resposta leve, 304). Ver watch.ts.
  const watcher = window.setInterval(() => {
    const data = state.local?.data;
    if (
      shouldWatch({
        shared: Boolean(data?.couple || data?.family),
        visible: document.visibilityState === "visible",
        online: navigator.onLine,
        status: state.status,
        queued: state.local?.queue.length ?? 0,
      })
    ) {
      retry();
    }
  }, WATCH_MS);

  // Um canal só, mesmo com a tela e o "+" ouvindo ao mesmo tempo.
  if (!channel) {
    channel = new BroadcastChannel(LOCK);
    channel.onmessage = async () => publish({ local: await transact(() => undefined) });
  }

  void start(owner);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("online", retry);
    window.removeEventListener("offline", wentOffline);
    document.removeEventListener("visibilitychange", visible);
    window.clearInterval(timer);
    window.clearInterval(watcher);
    if (listeners.size === 0) {
      channel?.close();
      channel = null;
    }
  };
}
