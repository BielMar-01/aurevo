"use client";

import { useState, useTransition } from "react";

type Result = { error?: string };

interface Props {
  action: (form: FormData) => Promise<Result>;
  submitLabel: string;
  /** Id da operação, para um reenvio não gravar duas vezes. */
  initialOperationId?: string;
  successMessage?: string;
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
  const [operationId, setOperationId] = useState(initialOperationId);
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
        form.reset();
        if (initialOperationId) setOperationId(crypto.randomUUID());
        setFeedback({ success: successMessage });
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
