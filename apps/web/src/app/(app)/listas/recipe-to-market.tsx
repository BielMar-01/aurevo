"use client";

import { ingredientsForMarket, scaleQuantity, spaceOf, type ListItem, type UserList } from "@aurevo/core";
import { ShoppingCart } from "lucide-react";
import { useState } from "react";
import { enqueue } from "@/lib/offline/store";
import { notify } from "@/lib/undo";

interface Props {
  list: UserList;
  /** Os ingredientes (itens da receita). */
  ingredients: ListItem[];
  /** Todos os itens de lista, para saber o que já está no Mercado. */
  everything: ListItem[];
  /** As porções escolhidas (RN-210): o que vai para o Mercado já vem multiplicado. */
  scale?: number;
}

/**
 * Leva os ingredientes que faltam para a lista de Mercado (RN-207). Vale o mesmo grupo da receita:
 * uma receita do Casal manda para o Mercado do Casal; uma só sua, para o seu.
 */
export function RecipeToMarket({ list, ingredients, everything, scale = 1 }: Props) {
  const [busy, setBusy] = useState(false);
  const target = spaceOf(list);
  const market = everything.filter((item) => item.list === "market" && !item.doneAt && spaceOf(item) === target);
  const lines = ingredientsForMarket(ingredients, market);
  if (ingredients.length === 0) return null;

  async function send() {
    if (busy) return;
    setBusy(true);
    // Em sequência, para a fila manter a ordem.
    for (const line of lines) {
      const saved = await enqueue({
        id: crypto.randomUUID(),
        itemId: crypto.randomUUID(),
        type: "create",
        kind: "list_item",
        list: "market",
        title: line.title,
        dueAt: null,
        createdAt: new Date().toISOString(),
        ...(target ? { shared: true, to: target } : {}),
        ...(line.quantity ? { quantity: scaleQuantity(line.quantity, scale).text } : {}),
      });
      if (!saved) break;
    }
    notify(`${lines.length === 1 ? "1 ingrediente levado" : `${lines.length} ingredientes levados`} para o Mercado.`);
    setBusy(false);
  }

  return lines.length === 0 ? (
    <p className="text-[0.8125rem] text-ink-muted">Os ingredientes que faltam já estão no Mercado.</p>
  ) : (
    <button type="button" className="button-ghost mt-2 inline-flex items-center gap-2" disabled={busy} onClick={() => void send()}>
      <ShoppingCart aria-hidden className="size-5" />
      Levar {lines.length === 1 ? "1 ingrediente" : `${lines.length} ingredientes`} para o Mercado
    </button>
  );
}
