"use client";

import type { MissionState } from "@aurevo/core";
import { Circle, CircleCheck, Clock } from "lucide-react";
import { markMission } from "@/lib/offline/kids-store";

interface Props {
  id: string;
  title: string;
  state: MissionState;
  points: number;
  granted: number;
  note: string | null;
  /** Marcada neste aparelho e ainda não enviada. */
  queued: boolean;
}

const ICON = { todo: Circle, returned: Circle, pending: Clock, approved: CircleCheck };

/** RN-088: alvo grande, linguagem simples e nada de punição. */
export function MissionButton({ id, title, state, points, granted, note, queued }: Props) {
  const Icon = ICON[state];

  const status = {
    todo: points > 0 ? `Vale ${points} pontos` : "Toque quando fizer",
    returned: note ? `Vamos tentar de novo: ${note}` : "Vamos tentar de novo?",
    pending: queued ? "Guardado. Vou avisar um adulto." : "Aguardando um adulto olhar",
    approved: granted > 0 ? `Muito bem! +${granted} pontos` : "Muito bem!",
  }[state];

  return (
    <li>
      <button
        type="button"
        onClick={() => markMission(id, state !== "pending")}
        disabled={state === "approved"}
        aria-pressed={state === "pending" || state === "approved"}
        className="flex min-h-18 w-full items-center gap-4 rounded-xl bg-surface-300 p-4 text-left"
      >
        <Icon
          aria-hidden
          className={`size-14 shrink-0 ${state === "approved" ? "text-positive" : state === "pending" ? "text-warning" : "text-line-strong"}`}
          strokeWidth={1.75}
        />
        <span className="min-w-0">
          <span className="block font-display text-xl font-semibold break-words">{title}</span>
          <span className="block text-ink-muted break-words">{status}</span>
        </span>
      </button>
    </li>
  );
}
