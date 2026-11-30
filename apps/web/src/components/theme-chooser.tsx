"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { currentTheme, setTheme, subscribeAppearance, THEMES, type Theme } from "@/lib/appearance";

const ICONS = { light: Sun, dark: Moon, system: Monitor };

export function ThemeChooser() {
  const theme = useSyncExternalStore(subscribeAppearance, currentTheme, () => null);
  return (
    <div role="group" aria-label="Tema" className="grid grid-cols-3 gap-2">
      {(Object.keys(THEMES) as Theme[]).map((key) => {
        const Icon = ICONS[key];
        return (
          <button
            key={key}
            type="button"
            aria-pressed={theme === key}
            onClick={() => setTheme(key)}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-md border font-semibold ${theme === key ? "border-ink bg-aura text-on-aura" : "border-line-strong"}`}
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.75} />
            {THEMES[key]}
          </button>
        );
      })}
    </div>
  );
}
