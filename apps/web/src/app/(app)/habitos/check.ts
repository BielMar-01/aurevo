import { enqueue } from "@/lib/offline/store";

/**
 * Define o que foi feito num dia. Zero desmarca. Sem quantidade, só marca.
 * A anotação, quando vem, substitui a do dia; vazia a apaga.
 */
export function setDay(itemId: string, day: string, amount: number | "mark", note?: string) {
  return enqueue({
    id: crypto.randomUUID(),
    itemId,
    type: "setCheck",
    day,
    checked: amount !== 0,
    ...(typeof amount === "number" && amount > 0
      ? { amount, ...(note === undefined ? {} : { note }) }
      : {}),
  });
}
