"use client";

import { useSyncExternalStore } from "react";
import { getState, watchState } from "./store";

/** A pessoa separa tarefas e hábitos por manhã, tarde e noite? Vale também sem rede. */
export function useDayPeriods(): boolean {
  return useSyncExternalStore(
    watchState,
    () => Boolean(getState().local?.data?.dayPeriods),
    () => false,
  );
}
