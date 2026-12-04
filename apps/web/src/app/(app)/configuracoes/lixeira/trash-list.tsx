"use client";

import { RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { restoreFromTrash } from "./actions";

export interface TrashRow {
  id: string;
  kind: "task" | "habit" | "list_item";
  title: string;
  deletedAt: string;
  shared: boolean;
}

const KIND = { task: "Tarefa", habit: "Hábito", list_item: "Item de lista" } as const;
const day = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

/** Quantos dias faltam para sumir de vez. */
const daysLeft = (deletedAt: string) => Math.max(0, 30 - Math.floor((Date.now() - Date.parse(deletedAt)) / 86_400_000));

export function TrashList({ rows }: { rows: TrashRow[] }) {
  const [back, setBack] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const left = rows.filter((row) => !back.has(row.id));

  if (rows.length === 0) return <p className="card text-ink-muted">A lixeira está vazia.</p>;
  return (
    <>
      {error && <p role="alert" className="mb-2 text-negative">{error}</p>}
      {back.size > 0 && <p role="status" className="mb-2 text-positive">{back.size === 1 ? "1 item voltou." : `${back.size} itens voltaram.`} Ele reaparece em Hoje, Tarefas ou Hábitos.</p>}
      <ul aria-label="Itens excluídos" className="card ruled">
        {left.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block break-words font-semibold">{row.title}</span>
              <span className="block text-[0.8125rem] text-ink-muted">
                {KIND[row.kind]}
                {row.shared ? " compartilhado" : ""} · excluído em {day.format(new Date(row.deletedAt))} · some em {daysLeft(row.deletedAt)} dias
              </span>
            </span>
            <button
              type="button"
              disabled={pending}
              aria-label={`Restaurar: ${row.title}`}
              className="button-ghost shrink-0"
              onClick={() =>
                start(async () => {
                  const result = await restoreFromTrash(row.id);
                  if (result.error) setError(result.error);
                  else {
                    setError("");
                    setBack((current) => new Set(current).add(row.id));
                  }
                })
              }
            >
              <RotateCcw aria-hidden className="size-4" /> Restaurar
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
