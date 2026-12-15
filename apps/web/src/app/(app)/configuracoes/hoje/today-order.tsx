"use client";

import { Heading } from "@/components/ui";
import { type TodaySection } from "@aurevo/core";
import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import { useTodayOrder } from "@/lib/today-order";

const LABELS: Record<TodaySection, string> = {
  tasks: "Tarefas de hoje",
  habits: "Hábitos de hoje",
  money: "Dinheiro e contas",
  lists: "Listas",
  workouts: "Treinos",
  focus: "Foco",
  week: "Resumo da semana",
};

/** Sobe e desce os blocos de Hoje. A ordem fica só neste aparelho. */
export function TodayOrder() {
  const [order, setOrder] = useTodayOrder();
  const move = (index: number, by: -1 | 1) => {
    const next = [...order];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    setOrder(next);
  };
  return (
    <section aria-labelledby="ordem" className="card mt-4">
      <Heading level={2} id="ordem">Ordem dos blocos</Heading>
      <p className="text-ink-muted">Suba o que você quer ver primeiro. Vale só neste aparelho.</p>
      <ol className="ruled mt-2">
        {order.map((key, index) => (
          <li key={key} className="flex items-center justify-between gap-2 py-1">
            <span>{LABELS[key]}</span>
            <span className="flex gap-1">
              <button type="button" disabled={index === 0} aria-label={`Subir: ${LABELS[key]}`} onClick={() => move(index, -1)} className="flex size-11 items-center justify-center rounded-md disabled:opacity-30">
                <ArrowUp aria-hidden className="size-5" />
              </button>
              <button type="button" disabled={index === order.length - 1} aria-label={`Descer: ${LABELS[key]}`} onClick={() => move(index, 1)} className="flex size-11 items-center justify-center rounded-md disabled:opacity-30">
                <ArrowDown aria-hidden className="size-5" />
              </button>
            </span>
          </li>
        ))}
      </ol>
      <button type="button" className="button-ghost mt-2" onClick={() => setOrder(null)}>
        <RotateCcw aria-hidden className="size-4" /> Voltar à ordem de fábrica
      </button>
    </section>
  );
}
