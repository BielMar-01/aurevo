"use client";

import { useState, useTransition } from "react";
import { notify } from "@/lib/undo";
import { useModal } from "./modal";

type Result = { error?: string };

interface Props {
  action: (form: FormData) => Promise<Result>;
  submitLabel: string;
  /** Id da operação, para um reenvio não gravar duas vezes. */
  initialOperationId?: string;
  /** null: quem chamou já avisa por conta própria. */
  successMessage?: string | null;
  className?: string;
  children: React.ReactNode;
}

const OFFLINE = "Sem conexão. Esta parte precisa de internet.";

/** Mantém o que foi digitado quando dá erro e limpa só depois de salvar. */
export function ActionForm({
  action,
  submitLabel,
  initialOperationId,
  successMessage,
  className = "flex flex-col gap-3",
  children,
}: Props) {
  const modal = useModal();
  // Cada abertura do modal é uma operação nova: reaproveitar o id faria o banco ignorar a segunda.
  // Dentro da mesma abertura, um reenvio mantém o id e não grava duas vezes.
  const [operationId, setOperationId] = useState(() =>
    modal && initialOperationId ? crypto.randomUUID() : initialOperationId,
  );
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setFeedback({});
    startTransition(async () => {
      try {
        const result = await action(values);
        if (result.error) return setFeedback({ error: result.error });
        if (modal) {
          if (successMessage !== null) notify(successMessage ?? "Salvo.");
          modal.close();
          return;
        }
        form.reset();
        if (initialOperationId) setOperationId(crypto.randomUUID());
        setFeedback({ success: successMessage ?? undefined });
      } catch (error) {
        // Redirecionamentos do servidor precisam seguir adiante.
        if (error && typeof error === "object" && "digest" in error) throw error;
        setFeedback({ error: OFFLINE });
      }
    });
  }

  return (
    <form onSubmit={submit} className={className}>
      {operationId && <input type="hidden" name="operationId" value={operationId} />}
      {children}
      <button className="button-primary" disabled={pending}>
        {pending ? "Salvando…" : submitLabel}
      </button>
      {feedback.error && (
        <p role="alert" className="w-full text-negative">
          {feedback.error}
        </p>
      )}
      {feedback.success && (
        <p role="status" className="w-full font-semibold text-positive">
          {feedback.success}
        </p>
      )}
    </form>
  );
}
