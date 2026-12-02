"use client";

import { Gauge, Sparkles, ZapOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { currentMotion, MOTIONS, setMotion, subscribeAppearance, type Motion } from "@/lib/appearance";

const ICONS = { auto: Gauge, full: Sparkles, reduced: ZapOff };

/** Quanto a tela se mexe. "Automático" respeita o pedido de menos movimento feito no aparelho. */
export function MotionChooser() {
  const motion = useSyncExternalStore(subscribeAppearance, currentMotion, () => null);
  return (
    <div role="group" aria-label="Animações" className="grid grid-cols-3 gap-2">
      {(Object.keys(MOTIONS) as Motion[]).map((key) => {
        const Icon = ICONS[key];
        return (
          <button
            key={key}
            type="button"
            aria-pressed={motion === key}
            onClick={() => setMotion(key)}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-md border font-semibold ${motion === key ? "border-ink bg-aura text-on-aura" : "border-line-strong"}`}
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.75} />
            {MOTIONS[key]}
          </button>
        );
      })}
    </div>
  );
}
