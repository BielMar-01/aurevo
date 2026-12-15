"use client";

import { Heading } from "@/components/ui";
import Link from "next/link";
import { useActionState } from "react";
import { PasswordInput } from "@/components/password-input";
import { signIn } from "../actions";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, {});

  return (
    <form action={action} className="card flex flex-col gap-4">
      <Heading level={2} as="h1">Entrar</Heading>
      <label className="flex flex-col gap-1 font-semibold">
        E-mail
        <input className="field font-normal" type="email" name="email" autoComplete="email" defaultValue={state.email} required />
      </label>
      <PasswordInput label="Senha" name="password" autoComplete="current-password" />
      <Link href="/esqueci-senha" className="-mt-2 flex min-h-11 items-center self-start text-[0.9375rem] font-semibold text-brand underline">
        Esqueci minha senha
      </Link>
      {state.error && (
        <p role="alert" className="text-negative">
          {state.error}
        </p>
      )}
      <button className="button-primary" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-ink-muted">
        Não tem conta?{" "}
        <Link href="/cadastrar" className="font-semibold text-brand underline">
          Criar conta
        </Link>
      </p>
    </form>
  );
}
