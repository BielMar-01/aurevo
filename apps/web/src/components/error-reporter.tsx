"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** Pega o que quebra sem a tela avisar. */
export function ErrorReporter() {
  useEffect(() => {
    const failed = (event: ErrorEvent) => {
      // Falha de imagem ou de arquivo não traz erro; só o que veio do código interessa.
      if (event.error || event.message) {
        reportError("screen", event.message, (event.error as Error | undefined)?.stack);
      }
    };
    const rejected = (event: PromiseRejectionEvent) => {
      const reason = event.reason as Error | string | undefined;
      const message = reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason);
      reportError("screen", message, reason instanceof Error ? reason.stack : undefined);
    };
    window.addEventListener("error", failed);
    window.addEventListener("unhandledrejection", rejected);
    return () => {
      window.removeEventListener("error", failed);
      window.removeEventListener("unhandledrejection", rejected);
    };
  }, []);
  return null;
}
