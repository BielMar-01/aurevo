"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { pushSupported } from "@/lib/push/client";

const KEY = "aurevo-push-prompt-dismissed";
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function canAsk() {
  try {
    return pushSupported() && Notification.permission === "default" && !localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

function dismiss() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    return;
  }
  for (const listener of listeners) listener();
}

/**
 * RN-113: o convite aparece só depois que a pessoa já usa o app, e não pede a permissão:
 * quem pede é o botão na tela de Avisos.
 */
export function NotifyPrompt({ used }: { used: boolean }) {
  const ask = useSyncExternalStore(subscribe, canAsk, () => false);
  if (!used || !ask || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return null;
  return (
    <aside className="card mb-4 flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 basis-full">Quer ser avisado antes de uma conta ou tarefa vencer?</p>
      <Link href="/avisos" className="button-primary">
        Ver avisos
      </Link>
      <button type="button" onClick={dismiss} className="button-ghost">
        Agora não
      </button>
    </aside>
  );
}
