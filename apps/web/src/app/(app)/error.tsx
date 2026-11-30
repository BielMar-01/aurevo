"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** Quando uma tela não abre. O número ajuda a achar a falha nos registros da hospedagem. */
export default function ScreenError({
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
      <p>Algo deu errado nesta tela. A falha foi anotada. Confira sua conexão e tente de novo.</p>
      <button type="button" onClick={reset} className="button-primary">
        Tentar de novo
      </button>
    </div>
  );
}
