"use client";

import { Heading } from "@/components/ui";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "../actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});

  if (state.notice) {
    return (
      <div role="status" className="card flex flex-col gap-3">
        <Heading level={2} as="h1">Veja o seu e-mail</Heading>
        <p>{state.notice}</p>
        <p className="text-[0.8125rem] text-ink-muted">
          Não chegou? Olhe a caixa de spam. O link vale por 1 hora e só funciona uma vez.
        </p>
        <Link href="/entrar" className="button-ghost">
          Voltar para Entrar
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="card flex flex-col gap-4">
      <Heading level={2} as="h1">Esqueci minha senha</Heading>
      <p className="text-ink-muted">Escreva o e-mail da sua conta. Se ele existir, enviamos um link para criar uma senha nova.</p>
      <label className="flex flex-col gap-1 font-semibold">
        E-mail
        <input className="field font-normal" type="email" name="email" autoComplete="email" defaultValue={state.email} required />
      </label>
      {state.error && (
        <p role="alert" className="text-negative">
          {state.error}
        </p>
      )}
      <button className="button-primary" disabled={pending}>
        {pending ? "Enviando…" : "Enviar o link"}
      </button>
      <p className="text-center">
        <Link href="/entrar" className="font-semibold text-brand underline">
          Voltar para Entrar
        </Link>
      </p>
    </form>
  );
}
