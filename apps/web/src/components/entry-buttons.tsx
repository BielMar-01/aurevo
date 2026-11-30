"use client";

import { ArrowLeftRight, Minus, Plus } from "lucide-react";
import { openEntry } from "@/lib/entry-modal";

/** Os atalhos para lançar, no topo do Dinheiro. */
export function EntryButtons({ canTransfer }: { canTransfer: boolean }) {
  return (
    <div role="group" aria-label="Lançar" className="flex flex-wrap gap-2">
      <button type="button" className="button-primary flex-1 gap-2" onClick={() => openEntry("expense")}>
        <Minus aria-hidden className="size-5" />
        Novo gasto
      </button>
      <button type="button" className="button-primary flex-1 gap-2" onClick={() => openEntry("income")}>
        <Plus aria-hidden className="size-5" />
        Nova receita
      </button>
      {canTransfer && (
        <button type="button" className="button-ghost flex-1 gap-2" onClick={() => openEntry("transfer")}>
          <ArrowLeftRight aria-hidden className="size-5" />
          Transferir
        </button>
      )}
    </div>
  );
}
