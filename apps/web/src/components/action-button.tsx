"use client";

import { useState, useTransition } from "react";

interface Props {
  action: () => Promise<{ error?: string }>;
  children: React.ReactNode;
  /** Pergunta antes de agir. */
  question?: string;
  className?: string;
}

export function ActionButton({ action, children, question, className = "button-primary" }: Props) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run() {
    if (question && !window.confirm(question)) return;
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
      <button type="button" onClick={run} disabled={pending} className={className}>
        {children}
      </button>
      {error && (
        <p role="alert" className="w-full text-negative">
          {error}
        </p>
      )}
    </>
  );
}
