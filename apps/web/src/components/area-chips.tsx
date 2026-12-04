"use client";

import { AREAS, type AreaFilter } from "@aurevo/core";
import { Briefcase, Home, Layers } from "lucide-react";
import { useArea } from "@/lib/use-area";

const OPTIONS: { value: AreaFilter; label: string; Icon: typeof Layers }[] = [
  { value: "all", label: "Tudo", Icon: Layers },
  { value: "personal", label: AREAS.personal, Icon: Home },
  { value: "work", label: AREAS.work, Icon: Briefcase },
];

/** Ver tudo, só o pessoal ou só o trabalho. A escolha é a mesma em Hoje, Tarefas e Hábitos. */
export function AreaChips() {
  const [area, setArea] = useArea();
  return (
    <div role="group" aria-label="Ver por área" className="mb-3 flex gap-1.5">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={area === value}
          onClick={() => setArea(value)}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[0.8125rem] font-semibold ${area === value ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
        >
          <Icon aria-hidden className="size-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** Marca discreta nas linhas que são do trabalho. */
export function WorkBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2 text-[0.75rem] font-semibold text-info">
      <Briefcase aria-hidden className="size-3" />
      Trabalho
    </span>
  );
}
