import type { ReactNode } from "react";
import { Card, type CardTone } from "./card";
import { Label } from "./label";
import { Progress } from "./progress";

/** Os cartões-resumo do topo de Hoje: 3 em linha; no celular o primeiro ocupa a linha toda e os outros dois dividem a de baixo. */
export function StatGrid({ children, columns = 3 }: { children: ReactNode; columns?: 2 | 3 }) {
  return (
    <div
      className={`mb-4 grid grid-cols-2 gap-2.5 sheet:gap-4 ${
        columns === 3 ? "nav:grid-cols-3 [&>:first-child]:col-span-2 nav:[&>:first-child]:col-span-1" : ""
      }`}
    >
      {children}
    </div>
  );
}

/**
 * Um número com rótulo, barra de progresso opcional e uma ação ("Ver tarefas"). `deep` é o cartão
 * azul-marinho do Dinheiro livre.
 */
export function Stat({
  label,
  value,
  note,
  progress,
  action,
  tone = "paper",
}: {
  label: string;
  value: ReactNode;
  /** Texto pequeno sob o número ("Até 5 de janeiro"). */
  note?: ReactNode;
  /** Barra sob o número (verde). */
  progress?: { value: number; max?: number; label: string };
  action?: ReactNode;
  tone?: CardTone;
}) {
  return (
    <Card as="div" tone={tone} className="flex min-w-0 flex-col !p-3.5 sheet:!p-5">
      <Label>{label}</Label>
      <p className="my-2 font-display text-[1.625rem] leading-none sheet:text-[2.125rem]">{value}</p>
      {note && <p className="text-[0.8125rem] opacity-80">{note}</p>}
      {progress && <Progress value={progress.value} max={progress.max} label={progress.label} tone="positive" className="my-3" />}
      {action && <div className="mt-auto pt-3">{action}</div>}
    </Card>
  );
}
