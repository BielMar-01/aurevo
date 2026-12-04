"use client";

import { orderSections, type TodaySection } from "@aurevo/core";
import { useLocalValue } from "./local-value";

export const ORDER_KEY = "aurevo-hoje-ordem";

/** A ordem dos blocos de Hoje neste aparelho, e como trocá-la. */
export function useTodayOrder(): [TodaySection[], (order: TodaySection[] | null) => void] {
  const [text, set] = useLocalValue(ORDER_KEY);
  let saved: unknown = null;
  try {
    saved = text ? JSON.parse(text) : null;
  } catch {
    saved = null;
  }
  return [orderSections(saved), (order) => set(order ? JSON.stringify(order) : null)];
}
