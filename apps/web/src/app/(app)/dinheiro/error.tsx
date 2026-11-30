"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

export default function MoneyError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError("crash", `${error.name}: ${error.message}`, error.digest ? `digest ${error.digest}` : error.stack);
  }, [error]);

  return (
    <div role="alert" className="card flex flex-col items-start gap-4">
      <p>Não consegui carregar seu dinheiro. Confira sua conexão e tente de novo.</p>
      <button type="button" onClick={reset} className="button-primary">
        Tentar de novo
      </button>
    </div>
  );
}
