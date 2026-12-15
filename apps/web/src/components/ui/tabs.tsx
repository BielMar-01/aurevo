"use client";

import type { ReactNode } from "react";
import { Chip } from "./chip";

export interface TabOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

/**
 * Escolha de uma opção entre poucas, em pílulas (Tudo, Pessoal, Trabalho). É um grupo de botões:
 * quem usa troca o conteúdo; aqui só se diz qual está escolhida.
 */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  label,
  className = "",
}: {
  options: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap gap-1.5${className ? ` ${className}` : ""}`}>
      {options.map((option) => (
        <Chip key={option.value} pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.icon}
          {option.label}
        </Chip>
      ))}
    </div>
  );
}
