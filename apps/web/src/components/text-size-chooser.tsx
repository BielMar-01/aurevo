"use client";

import { useSyncExternalStore } from "react";
import { currentTextSize, setTextSize, subscribeAppearance, TEXT_SIZES, type TextSize } from "@/lib/appearance";

const SAMPLE_SIZE = { normal: "text-base", large: "text-xl", larger: "text-2xl" } as const;

/** O tamanho do texto de todo o aplicativo, neste aparelho. */
export function TextSizeChooser() {
  const size = useSyncExternalStore(subscribeAppearance, currentTextSize, () => null);
  return (
    <div role="group" aria-label="Tamanho do texto" className="grid grid-cols-3 gap-2">
      {(Object.keys(TEXT_SIZES) as TextSize[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={size === key}
          onClick={() => setTextSize(key)}
          className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-md border font-semibold ${size === key ? "border-ink bg-aura text-on-aura" : "border-line-strong"}`}
        >
          <span aria-hidden className={`font-display ${SAMPLE_SIZE[key]}`}>Aa</span>
          {TEXT_SIZES[key]}
        </button>
      ))}
    </div>
  );
}
