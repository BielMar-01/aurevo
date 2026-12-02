"use client";

import { useActionState } from "react";
import { verifyCode } from "./actions";

export function VerifyForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(verifyCode, {});
  return (
    <form action={action} className="card flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold">Verificação em duas etapas</h1>
      <p className="text-ink-muted">Abra o aplicativo de códigos e digite o código de 6 números da Aurevo.</p>
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1 font-semibold">
        Código
        <input className="field font-normal tracking-widest" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus />
      </label>
      {state.error && (
        <p role="alert" className="text-negative">
          {state.error}
        </p>
      )}
      <button className="button-primary" disabled={pending}>
        {pending ? "Conferindo…" : "Verificar"}
      </button>
    </form>
  );
}
