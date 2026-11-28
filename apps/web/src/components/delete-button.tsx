"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

interface Props {
  action: () => Promise<{ error?: string }>;
  label: string;
  /** Pergunta antes de apagar. */
  question: string;
}

export function ConfirmDeleteButton({ action, label, question }: Props) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function remove() {
    if (!window.confirm(question)) return;
    setError(undefined);
    startTransition(async () => {
      try {
        setError((await action()).error);
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setError("Sem conexão. Esta parte precisa de internet.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={remove}
        disabled={pending}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted disabled:opacity-50"
      >
        <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
      {error && (
        <p role="alert" className="w-full text-[13px] text-negative">
          {error}
        </p>
      )}
    </>
  );
}
