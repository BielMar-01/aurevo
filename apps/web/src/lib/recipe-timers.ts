"use client";

import {
  markRecipeRung,
  readRecipeTimers,
  startRecipeTimer,
  stopRecipeTimer,
  type RecipeTimer,
} from "@aurevo/core";
import { useMemo, useSyncExternalStore } from "react";
import { primeAlarm } from "./alarm";

/** Só espelha no servidor quem já deu a permissão de avisos neste aparelho. */
const pushWanted = () => typeof Notification !== "undefined" && Notification.permission === "granted";

/** Avisa o servidor (RN-212). Sem rede ou com erro, o cronômetro segue só no aparelho. */
function mirror(method: "POST" | "DELETE", body: object) {
  if (!pushWanted()) return;
  void fetch("/api/recipe-timers", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {});
}

/**
 * Os cronômetros dos passos das receitas (RN-211) ficam só neste aparelho (localStorage), então
 * continuam certos ao trocar de tela e ao recarregar: o que vale é a hora em que acabam.
 */
const KEY = "aurevo-receita-cronometros";
const listeners = new Set<() => void>();

function raw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function save(timers: RecipeTimer[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(timers));
  } catch {
    // Sem armazenamento, o cronômetro vale só até fechar a tela.
  }
  for (const listener of listeners) listener();
}

const current = () => readRecipeTimers(raw());

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Outra aba mudou os cronômetros.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Os cronômetros em andamento; atualiza quando algum muda, aqui ou em outra aba. */
export function useRecipeTimers(): RecipeTimer[] {
  const text = useSyncExternalStore(subscribe, raw, () => null);
  return useMemo(() => readRecipeTimers(text), [text]);
}

/** Começa (ou reinicia) o cronômetro de um passo. Chamar num toque: o navegador só libera o som assim. */
export function startStepTimer(input: { id: string; title: string; seconds: number }) {
  primeAlarm();
  const next = startRecipeTimer(current(), input, Date.now());
  save(next);
  const started = next.find((timer) => timer.id === input.id);
  // O servidor manda o aviso se o app estiver fechado quando acabar.
  if (started) mirror("POST", { id: started.id, title: started.title, endsAt: started.endsAt });
}

export function stopStepTimer(id: string) {
  save(stopRecipeTimer(current(), id));
  mirror("DELETE", { id });
}

/** Marca como tocados; devolve só os que ainda não tinham tocado (duas abas não tocam em dobro). */
export function claimRing(ids: string[]): string[] {
  const fresh = current().filter((timer) => ids.includes(timer.id) && !timer.rung).map((timer) => timer.id);
  if (fresh.length > 0) {
    save(markRecipeRung(current(), fresh));
    // Tocou aqui, com o app aberto: o servidor não precisa mandar o aviso de novo.
    for (const id of fresh) mirror("DELETE", { id });
  }
  return fresh;
}
