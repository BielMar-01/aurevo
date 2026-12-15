import type { ActiveTimer, ActiveWorkout, Operation, TimerConfig, TimerKind, TodayData } from "@aurevo/core";

/** Tudo o que a tela Hoje guarda no aparelho, num registro só. */
export interface LocalState {
  userId: string;
  /** Último estado recebido do servidor; null antes da primeira sincronização. */
  data: TodayData | null;
  savedAt: string | null;
  /** A etiqueta da última resposta de /api/today: com ela o servidor diz "não mudou" sem refazer tudo. */
  etag?: string | null;
  queue: Operation[];
  /** Nomes do que o servidor recusou, até a pessoa ver o aviso. */
  rejected: string[];
  /** O treino em andamento: só existe neste aparelho até terminar. */
  workout?: ActiveWorkout | null;
  /** O treino por tempo em andamento. Só um treino por vez. */
  timer?: ActiveTimer | null;
  /** Os últimos valores usados em cada modelo, neste aparelho. */
  timerConfigs?: Partial<Record<TimerKind, TimerConfig>>;
}

const DATABASE = "aurevo";
const STORE = "state";
/** O registro único da versão 1: migrado para as partes abaixo na primeira abertura. */
const LEGACY_KEY = "today";
const VERSION = 2;

/**
 * Cada parte do estado tem a própria chave. Tocar numa tarefa regrava a fila e os dados; marcar uma
 * série do treino regrava só o treino, sem reescrever as tarefas (que podem ser milhares).
 */
const PARTS = ["meta", "data", "queue", "workout", "timer", "timerConfigs"] as const;
export type Part = (typeof PARTS)[number];

interface Meta {
  userId: string;
  savedAt: string | null;
  etag?: string | null;
  rejected: string[];
}

type Parts = Partial<Record<Part, unknown>>;

/** Junta as partes lidas no estado; sem "meta" não há estado (aparelho vazio). */
function assemble(parts: Parts): LocalState | null {
  const meta = parts.meta as Meta | undefined;
  if (!meta) return null;
  return {
    userId: meta.userId,
    savedAt: meta.savedAt,
    ...(meta.etag !== undefined ? { etag: meta.etag } : {}),
    rejected: meta.rejected,
    data: (parts.data as LocalState["data"] | undefined) ?? null,
    queue: (parts.queue as LocalState["queue"] | undefined) ?? [],
    ...(parts.workout !== undefined ? { workout: parts.workout as LocalState["workout"] } : {}),
    ...(parts.timer !== undefined ? { timer: parts.timer as LocalState["timer"] } : {}),
    ...(parts.timerConfigs !== undefined ? { timerConfigs: parts.timerConfigs as LocalState["timerConfigs"] } : {}),
  };
}

/** O estado dividido nas partes que são guardadas. Opcionais ausentes ou nulos não ocupam chave. */
function split(state: LocalState): Parts {
  const meta: Meta = {
    userId: state.userId,
    savedAt: state.savedAt,
    rejected: state.rejected,
    ...(state.etag !== undefined ? { etag: state.etag } : {}),
  };
  return {
    meta,
    data: state.data,
    queue: state.queue,
    workout: state.workout ?? undefined,
    timer: state.timer ?? undefined,
    timerConfigs: state.timerConfigs,
  };
}

const sameMeta = (a: Meta | undefined, b: Meta | undefined) =>
  Boolean(a && b) && a!.userId === b!.userId && a!.savedAt === b!.savedAt && a!.etag === b!.etag && a!.rejected === b!.rejected;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      // Da versão 1 (um registro só) para as partes, na mesma transação do upgrade: ou migra tudo ou nada.
      if (event.oldVersion === 1) {
        const store = request.transaction!.objectStore(STORE);
        const read = store.get(LEGACY_KEY);
        read.onsuccess = () => {
          const legacy = read.result as LocalState | undefined;
          if (!legacy) return;
          const parts = split(legacy);
          for (const part of PARTS) if (parts[part] !== undefined) store.put(parts[part], part);
          store.delete(LEGACY_KEY);
        };
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Lê as partes pedidas com callbacks (sem Promise no meio): a transação continua ativa até o
 * último `get`, em qualquer navegador.
 */
function readParts(store: IDBObjectStore, wanted: readonly Part[], done: (parts: Parts) => void): void {
  const parts: Parts = {};
  let pending = wanted.length;
  for (const part of wanted) {
    const request = store.get(part);
    request.onsuccess = () => {
      parts[part] = request.result;
      if (--pending === 0) done(parts);
    };
  }
}

/**
 * Lê e regrava na mesma transação, então duas abas não perdem operações uma da outra.
 * `change` devolve o novo estado, null para apagar ou undefined para só ler. Só as partes que mudaram
 * são regravadas (comparadas por identidade: quem muda o estado devolve objetos novos, nunca altera
 * os que recebeu).
 */
export async function transact(
  change: (current: LocalState | null) => LocalState | null | undefined,
): Promise<LocalState | null> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      const store = transaction.objectStore(STORE);
      let result: LocalState | null = null;
      readParts(store, PARTS, (before) => {
        try {
          const current = assemble(before);
          const next = change(current);
          result = next === undefined ? current : next;
          if (next === null) {
            for (const part of PARTS) store.delete(part);
          } else if (next !== undefined) {
            const after = split(next);
            for (const part of PARTS) {
              const changed =
                part === "meta"
                  ? !sameMeta(before.meta as Meta | undefined, after.meta as Meta)
                  : !Object.is(before[part] ?? undefined, after[part] ?? undefined);
              if (!changed) continue;
              if (after[part] === undefined) store.delete(part);
              else store.put(after[part], part);
            }
          }
        } catch (error) {
          // Um erro em `change` desfaz a transação inteira, como acontecia com o registro único.
          transaction.abort();
          reject(error);
        }
      });
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Lê só algumas partes, sem desserializar as tarefas quando não são precisas (saber se há treino em
 * andamento ou quantas operações esperam). Os campos que não foram pedidos ficam com o valor vazio.
 */
export async function peek(...wanted: Part[]): Promise<LocalState | null> {
  const db = await open();
  try {
    const parts = await new Promise<Parts>((resolve, reject) => {
      const transaction = db.transaction(STORE, "readonly");
      let read: Parts = {};
      readParts(transaction.objectStore(STORE), ["meta", ...wanted], (parts) => (read = parts));
      transaction.oncomplete = () => resolve(read);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    return assemble(parts);
  } finally {
    db.close();
  }
}
