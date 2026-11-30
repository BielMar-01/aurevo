"use client";

/** Qual lançamento está sendo feito no modal; null: fechado. */
export type EntryType = "expense" | "income" | "transfer";

/** Avisa as telas que buscam o dinheiro por conta própria. */
export const MONEY_CHANGED = "aurevo:money-changed";

export interface EntryRequest {
  type: EntryType;
  /** A conta ou o cartão já escolhido. */
  account?: string;
}

let current: EntryRequest | null = null;
const listeners = new Set<() => void>();

function set(next: EntryRequest | null) {
  current = next;
  for (const listener of listeners) listener();
}

export const getEntry = () => current;
export const openEntry = (type: EntryType = "expense", account?: string) => set({ type, account });
export const closeEntry = () => set(null);

export function watchEntry(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
