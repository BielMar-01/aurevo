"use client";

/** Qual lançamento está sendo feito no modal; null: fechado. */
export type EntryType = "expense" | "income" | "transfer";

/** Avisa as telas que buscam o dinheiro por conta própria. */
export const MONEY_CHANGED = "aurevo:money-changed";

let current: EntryType | null = null;
const listeners = new Set<() => void>();

function set(next: EntryType | null) {
  current = next;
  for (const listener of listeners) listener();
}

export const getEntry = () => current;
export const openEntry = (type: EntryType = "expense") => set(type);
export const closeEntry = () => set(null);

export function watchEntry(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
