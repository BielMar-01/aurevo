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
const KEY = "today";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Lê e regrava na mesma transação, então duas abas não perdem operações uma da outra.
 * `change` devolve o novo estado, null para apagar ou undefined para só ler.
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
      const read = store.get(KEY);
      read.onsuccess = () => {
        const current = (read.result as LocalState | undefined) ?? null;
        const next = change(current);
        result = next === undefined ? current : next;
        if (next === null) store.delete(KEY);
        else if (next !== undefined) store.put(next, KEY);
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}
