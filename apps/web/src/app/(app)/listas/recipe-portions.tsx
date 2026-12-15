"use client";

import { factorLabel, PORTION_FACTORS } from "@aurevo/core";

interface Props {
  factor: number;
  onChange: (factor: number) => void;
}

/**
 * Escolhe quantas vezes a receita vai ser feita (RN-210). Só muda o que aparece e o que vai para o
 * Mercado: a receita guardada continua com as quantidades originais.
 */
export function RecipePortions({ factor, onChange }: Props) {
  return (
    <fieldset className="card mb-3 py-3" data-no-draft>
      <legend className="sr-only">Porções</legend>
      <p className="font-semibold">Porções</p>
      <p className="text-[0.8125rem] text-ink-muted">
        Multiplique os ingredientes: 2× faz o dobro. A receita guardada não muda.
      </p>
      <div role="group" aria-label="Quantas vezes fazer a receita" className="mt-2 flex flex-wrap gap-1.5">
        {PORTION_FACTORS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={factor === option}
            onClick={() => onChange(option)}
            className={`min-h-11 min-w-12 rounded-full px-4 font-semibold ${factor === option ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
          >
            {factorLabel(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
