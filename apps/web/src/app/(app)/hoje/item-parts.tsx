"use client";

import { CloudUpload, Trash2 } from "lucide-react";
import { enqueue } from "@/lib/offline/store";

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
