"use client";

import type { Sharing } from "@aurevo/core";
import { CloudUpload, Lock, Trash2, UserRound, Users } from "lucide-react";
import { enqueue } from "@/lib/offline/store";

/** Quem vê o item, e quem o criou quando não foi a própria pessoa. */
export function VisibilityLabel({ shared, author }: Sharing) {
  const Icon = shared ? Users : Lock;
  return (
    <>
      {shared && (
        <span className="rounded-full bg-space-couple-soft px-3 py-0.5 font-semibold text-space-couple">
          Casal
        </span>
      )}
      <span className="inline-flex items-center gap-1">
        <Icon aria-hidden className="size-4" />
        {shared ? (author ? `por ${author}` : "Compartilhado") : "Só você"}
      </span>
    </>
  );
}

/** RN-035: muda quem vê. Só aparece para quem criou. */
export function ShareButton({ itemId, title, shared }: { itemId: string; title: string; shared: boolean }) {
  const Icon = shared ? UserRound : Users;
  const label = shared ? `Deixar só para você: ${title}` : `Compartilhar com o casal: ${title}`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        void enqueue({ id: crypto.randomUUID(), itemId, type: "setShared", shared: !shared });
      }}
      className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted"
    >
      <Icon aria-hidden className="size-5" strokeWidth={1.75} />
    </button>
  );
}

export function WaitingChip() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-3 py-0.5 font-semibold text-warning">
      <CloudUpload aria-hidden className="size-4" />
      Aguardando envio
    </span>
  );
}

interface DeleteProps {
  itemId: string;
  label: string;
  /** Pergunta antes de apagar, quando a exclusão leva mais do que o item. */
  question?: string;
}

export function DeleteButton({ itemId, label, question }: DeleteProps) {
  return (
    <button
      type="button"
      aria-label={label}
      // RN-056: exclusão lógica.
      onClick={() => {
        if (question && !window.confirm(question)) return;
        void enqueue({
          id: crypto.randomUUID(),
          itemId,
          type: "delete",
          deletedAt: new Date().toISOString(),
        });
      }}
      className="flex size-11 items-center justify-center rounded-full text-ink-muted"
    >
      <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
    </button>
  );
}
