"use client";

import type { MissionState } from "@aurevo/core";
import { Circle, CircleCheck, Clock } from "lucide-react";
import { useState, useTransition } from "react";
import { toggleMission } from "./actions";

interface Props {
  id: string;
  title: string;
  state: MissionState;
  points: number;
  granted: number;
  note: string | null;
}

const ICON = { todo: Circle, returned: Circle, pending: Clock, approved: CircleCheck };

/** RN-088: alvo grande, linguagem simples e nada de punição. */
export function MissionButton({ id, title, state, points, granted, note }: Props) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const Icon = ICON[state];

  const status = {
    todo: points > 0 ? `Vale ${points} pontos` : "Toque quando fizer",
    returned: note ? `Vamos tentar de novo: ${note}` : "Vamos tentar de novo?",
    pending: "Aguardando um adulto olhar",
    approved: granted > 0 ? `Muito bem! +${granted} pontos` : "Muito bem!",
  }[state];

  function tap() {
    setError(undefined);
    startTransition(async () => {
      try {
        setError((await toggleMission(id, state !== "pending")).error);
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setError("Sem internet. Chame um adulto.");
      }
    });
  }

  return (
    <li>
      <button
        type="button"
        onClick={tap}
        disabled={pending || state === "approved"}
        aria-pressed={state === "pending" || state === "approved"}
        className="flex min-h-18 w-full items-center gap-4 rounded-xl bg-surface-300 p-4 text-left"
      >
        <Icon
          aria-hidden
          className={`size-14 shrink-0 ${state === "approved" ? "text-positive" : state === "pending" ? "text-warning" : "text-line-strong"}`}
          strokeWidth={1.75}
        />
        <span className="min-w-0">
          <span className="block font-display text-xl font-bold break-words">{title}</span>
          <span className="block text-ink-muted break-words">{status}</span>
        </span>
      </button>
      {error && (
        <p role="alert" className="mt-1 text-negative">
          {error}
        </p>
      )}
    </li>
  );
}
