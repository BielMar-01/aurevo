"use client";

import { enqueue } from "./offline/store";

export interface Undo {
  key: number;
  message: string;
  run: () => void;
}

/** Tempo para a pessoa se arrepender. */
const VISIBLE_MS = 10_000;

let current: Undo | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let count = 0;
const listeners = new Set<() => void>();

function show(next: Undo | null) {
  clearTimeout(timer);
  current = next;
  if (next) timer = setTimeout(() => show(null), VISIBLE_MS);
  for (const listener of listeners) listener();
}

export const getUndo = () => current;
export const dismissUndo = () => show(null);

export function watchUndo(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Só o último aviso fica: um novo substitui o anterior. */
export function offerUndo(message: string, run: () => void) {
  show({ key: ++count, message, run });
}

/** RN-056: a exclusão é lógica, então dá para desfazer, com ou sem rede. */
export async function deleteItems(itemIds: string[], message: string) {
  const deletedAt = new Date().toISOString();
  // Em sequência, para a fila manter a ordem.
  for (const itemId of itemIds) {
    if (!(await enqueue({ id: crypto.randomUUID(), itemId, type: "delete", deletedAt }))) return;
  }
  offerUndo(message, () => {
    void (async () => {
      for (const itemId of itemIds) {
        await enqueue({ id: crypto.randomUUID(), itemId, type: "restore" });
      }
    })();
  });
}
