import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActiveWorkout, Operation, TodayData } from "@aurevo/core";
import { peek, transact, type LocalState } from "./db";

const USER = "00000000-0000-4000-8000-0000000000aa";
const data = { tasks: [{ id: "t1", title: "Pagar luz" }] } as unknown as TodayData;
const op = (id: string) => ({ id, itemId: id, type: "delete", deletedAt: "2026-12-15T10:00:00.000Z" }) as Operation;
const workout = (name: string) => ({ id: "w1", name }) as unknown as ActiveWorkout;

const blank = (): LocalState => ({ userId: USER, data: null, savedAt: null, queue: [], rejected: [] });
const full = (): LocalState => ({ ...blank(), data, savedAt: "2026-12-15T09:00:00.000Z", etag: "v1", queue: [op("a")] });

/** Quais chaves o IndexedDB regravou durante a função. */
async function writtenKeys(run: () => Promise<unknown>) {
  const put = vi.spyOn(IDBObjectStore.prototype, "put");
  const del = vi.spyOn(IDBObjectStore.prototype, "delete");
  await run();
  const keys = { put: put.mock.calls.map((call) => call[1] as string), del: del.mock.calls.map((call) => call[0] as string) };
  put.mockRestore();
  del.mockRestore();
  return keys;
}

beforeEach(async () => {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("aurevo");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
});
afterEach(() => vi.restoreAllMocks());

describe("armazenamento do aparelho em partes (B2)", () => {
  it("aparelho vazio não tem estado; o que se grava volta igual", async () => {
    expect(await transact(() => undefined)).toBeNull();
    await transact(() => full());
    expect(await transact(() => undefined)).toEqual(full());
  });

  it("marcar série do treino regrava só o treino, sem tocar nas tarefas nem na fila", async () => {
    await transact(() => full());
    const keys = await writtenKeys(() => transact((c) => ({ ...c!, workout: workout("Treino A") })));
    expect(keys).toEqual({ put: ["workout"], del: [] });
    const again = await writtenKeys(() => transact((c) => ({ ...c!, workout: workout("Treino B") })));
    expect(again.put).toEqual(["workout"]);
    expect((await transact(() => undefined))?.workout).toEqual(workout("Treino B"));
  });

  it("terminar o treino apaga só a chave do treino", async () => {
    await transact(() => ({ ...full(), workout: workout("A") }));
    const keys = await writtenKeys(() => transact((c) => ({ ...c!, workout: null })));
    expect(keys).toEqual({ put: [], del: ["workout"] });
    expect((await transact(() => undefined))?.workout).toBeUndefined();
  });

  it("concluir uma tarefa regrava a fila e os dados, não o treino", async () => {
    await transact(() => ({ ...full(), workout: workout("A") }));
    const keys = await writtenKeys(() =>
      transact((c) => ({ ...c!, data: { ...data }, queue: [...c!.queue, op("b")] })),
    );
    expect(keys.put.sort()).toEqual(["data", "queue"]);
  });

  it("ler sem mudar não grava nada", async () => {
    await transact(() => full());
    expect(await writtenKeys(() => transact(() => undefined))).toEqual({ put: [], del: [] });
  });

  it("null apaga tudo, inclusive o treino em andamento", async () => {
    await transact(() => ({ ...full(), workout: workout("A") }));
    await transact(() => null);
    expect(await transact(() => undefined)).toBeNull();
    expect(await peek("queue", "workout")).toBeNull();
  });

  it("um erro na mudança desfaz a transação e nada é gravado", async () => {
    await transact(() => full());
    await expect(
      transact(() => {
        throw new Error("falhou");
      }),
    ).rejects.toThrow("falhou");
    expect(await transact(() => undefined)).toEqual(full());
  });

  it("duas gravações ao mesmo tempo não perdem operações da fila", async () => {
    await transact(() => blank());
    const add = (id: string) => transact((c) => ({ ...c!, queue: [...c!.queue, op(id)] }));
    await Promise.all([add("1"), add("2"), add("3"), add("4")]);
    const ids = (await transact(() => undefined))!.queue.map((o) => o.id).sort();
    expect(ids).toEqual(["1", "2", "3", "4"]);
  });

  it("peek lê só as partes pedidas", async () => {
    await transact(() => ({ ...full(), workout: workout("A") }));
    const quick = await peek("queue");
    expect(quick?.userId).toBe(USER);
    expect(quick?.queue).toHaveLength(1);
    expect(quick?.data).toBeNull(); // não foi lida
    expect(quick?.workout).toBeUndefined();
    expect((await peek("workout"))?.workout).toEqual(workout("A"));
  });

  it("migra o registro único da versão 1 para as partes sem perder nada", async () => {
    const legacy: LocalState = { ...full(), workout: workout("Antigo"), rejected: ["x"] };
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("aurevo", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("state");
      open.onsuccess = () => {
        const tx = open.result.transaction("state", "readwrite");
        tx.objectStore("state").put(legacy, "today");
        tx.oncomplete = () => {
          open.result.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
    expect(await transact(() => undefined)).toEqual(legacy);
    // O registro velho foi removido: só as partes ficaram.
    const keys = await new Promise<IDBValidKey[]>((resolve) => {
      const open = indexedDB.open("aurevo");
      open.onsuccess = () => {
        const request = open.result.transaction("state").objectStore("state").getAllKeys();
        request.onsuccess = () => {
          open.result.close();
          resolve(request.result);
        };
      };
    });
    expect(keys).not.toContain("today");
    expect(keys).toEqual(expect.arrayContaining(["meta", "data", "queue", "workout"]));
  });
});
