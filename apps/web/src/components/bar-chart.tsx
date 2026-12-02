"use client";

import { useState } from "react";

export interface Bar {
  key: string;
  /** Curto, para o eixo. */
  label: string;
  /** Completo, para a leitura e a tabela. */
  name: string;
  value: number;
  /** O valor escrito, como "3 treinos". */
  text: string;
}

/**
 * Barras de uma série só, num eixo que começa em zero. Tocar, passar o mouse ou focar uma barra
 * mostra o valor dela; a tabela traz todos.
 */
export function BarChart({ title, bars, valueHeader }: { title: string; bars: Bar[]; valueHeader: string }) {
  const [picked, setPicked] = useState<string>();
  const shown = bars.find((bar) => bar.key === picked) ?? bars.at(-1);
  const max = Math.max(...bars.map((bar) => bar.value), 0);
  const top = bars.find((bar) => bar.value === max);
  if (!shown) return null;

  return (
    <figure className="m-0">
      <p role="status" className="text-[0.8125rem] text-ink-muted">
        {shown.name}: <strong className="text-ink">{shown.text}</strong>
      </p>
      {/* A linha de cima marca o maior valor; a de baixo é o zero. */}
      <p aria-hidden className="mt-2 border-b border-line pb-0.5 text-right text-[0.6875rem] text-ink-muted">
        {max > 0 ? `maior: ${top!.text}` : "sem registros"}
      </p>
      <div role="group" aria-label={title} className="flex h-28 items-end gap-0.5 border-b border-line-strong">
        {bars.map((bar, index) => (
          <button
            key={bar.key}
            type="button"
            aria-label={`${bar.name}: ${bar.text}`}
            aria-pressed={bar.key === shown.key}
            onClick={() => setPicked(bar.key)}
            onMouseEnter={() => setPicked(bar.key)}
            onFocus={() => setPicked(bar.key)}
            // O alvo é a coluna inteira, não só a barra.
            className="flex h-full min-w-0 flex-1 items-end justify-center"
          >
            <span
              aria-hidden
              className="bar-y block w-full max-w-6 rounded-t-[4px]"
              style={{
                animationDelay: `${Math.min(index, 30) * 12}ms`,
                height: bar.value > 0 ? `max(${(bar.value / max) * 100}%, 3px)` : 0,
                background:
                  bar.key === shown.key
                    ? "var(--brand)"
                    : "color-mix(in srgb, var(--brand) 55%, var(--surface-200))",
              }}
            />
          </button>
        ))}
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-[0.6875rem] text-ink-muted">
        <span>{bars[0]!.label}</span>
        {bars.length > 1 && <span>{bars.at(-1)!.label}</span>}
      </div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-[0.8125rem] font-semibold text-brand">
          Ver em tabela
        </summary>
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{title}</caption>
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-1 font-semibold">Quando</th>
              <th className="py-1 text-right font-semibold">{valueHeader}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {[...bars].reverse().map((bar) => (
              <tr key={bar.key} className="border-t border-line">
                <td className="py-1">{bar.name}</td>
                <td className="py-1 text-right">{bar.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
