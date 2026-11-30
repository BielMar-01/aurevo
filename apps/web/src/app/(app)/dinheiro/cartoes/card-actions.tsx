"use client";

import { Plus } from "lucide-react";
import { openEntry } from "@/lib/entry-modal";

/** Abre o lançamento já com este cartão: é nele que dá para escolher as parcelas. */
export function NewPurchaseButton({ card, name }: { card: string; name: string }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`Nova compra no ${name}`}
      onClick={() => openEntry("expense", card)}
      className="button-primary gap-2"
    >
      <Plus aria-hidden className="size-5" />
      Nova compra
    </button>
  );
}
