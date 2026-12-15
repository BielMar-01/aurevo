"use client";

import { X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { dismissUndo, getUndo, watchUndo } from "@/lib/undo";

/** O aviso com "Desfazer", acima da barra de baixo. A região fica sempre na tela para ser lida. */
export function UndoToast() {
  const undo = useSyncExternalStore(watchUndo, getUndo, () => null);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+var(--safe-bottom))] z-40 flex justify-center px-4 nav:bottom-6 nav:pl-(--menu-width)"
    >
      {undo && (
        <div
          key={undo.key}
          className="animate-slide-up pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-md border-l-4 border-l-aura bg-brand-deep py-1 text-on-brand-deep pr-1 pl-4 shadow-lg"
        >
          <p className="min-w-0 flex-1 py-2 break-words">{undo.message}</p>
          {undo.run && (
            <button
              type="button"
              className="min-h-11 shrink-0 px-2 font-semibold text-aura underline"
              onClick={() => {
                dismissUndo();
                undo.run!();
              }}
            >
              Desfazer
            </button>
          )}
          <button
            type="button"
            aria-label="Fechar aviso"
            className="flex size-11 shrink-0 items-center justify-center"
            onClick={dismissUndo}
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
