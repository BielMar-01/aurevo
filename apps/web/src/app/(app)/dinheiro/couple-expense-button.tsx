"use client";

import { useState, useTransition } from "react";
import { setCoupleExpense } from "./actions";

/** Põe ou tira uma despesa do acerto do casal. */
export function CoupleExpenseButton({ id, title, couple }: { id: string; title: string; couple: boolean }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function toggle() {
    setError(undefined);
    startTransition(async () => {
      try {
        setError((await setCoupleExpense(id, !couple)).error);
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
        onClick={toggle}
        disabled={pending}
        aria-pressed={couple}
        aria-label={`Despesa do casal: ${title}`}
        className={`mt-1 min-h-11 rounded-full px-3 text-[0.8125rem] font-semibold disabled:opacity-50 ${couple ? "bg-space-couple-soft text-space-couple" : "border border-line-strong text-ink-muted"}`}
      >
        {couple ? "Do casal ✓" : "Marcar do casal"}
      </button>
      {error && (
        <p role="alert" className="text-[0.8125rem] text-negative">
          {error}
        </p>
      )}
    </>
  );
}
