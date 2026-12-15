"use client";

import { AREAS, type AreaFilter } from "@aurevo/core";
import { Briefcase, Home, Layers } from "lucide-react";
import { useArea } from "@/lib/use-area";
import { Badge } from "./ui/chip";
import { Tabs } from "./ui/tabs";

const OPTIONS: { value: AreaFilter; label: string; Icon: typeof Layers }[] = [
  { value: "all", label: "Tudo", Icon: Layers },
  { value: "personal", label: AREAS.personal, Icon: Home },
  { value: "work", label: AREAS.work, Icon: Briefcase },
];

/** Ver tudo, só o pessoal ou só o trabalho. A escolha é a mesma em Hoje, Tarefas e Hábitos. */
export function AreaChips() {
  const [area, setArea] = useArea();
  return (
    <Tabs
      label="Ver por área"
      className="mb-3"
      value={area}
      onChange={setArea}
      options={OPTIONS.map(({ value, label, Icon }) => ({ value, label, icon: <Icon aria-hidden className="size-4" /> }))}
    />
  );
}

/** Marca discreta nas linhas que são do trabalho. */
export function WorkBadge() {
  return (
    <Badge tone="info">
      <Briefcase aria-hidden className="size-3" />
      Trabalho
    </Badge>
  );
}
