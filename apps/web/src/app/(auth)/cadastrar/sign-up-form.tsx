"use client";

import { Heading } from "@/components/ui";
import { PASSWORD_RULES } from "@aurevo/core";
import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { PasswordInput } from "@/components/password-input";
import { signUp } from "../actions";

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, {});
  const [password, setPassword] = useState("");

  if (state.notice) {
    return (
      <p role="status" className="card">
        {state.notice}
      </p>
    );
  }

  return (
    // O React limpa o formulário após o envio; a senha controlada volta a ficar vazia junto.
    <form action={action} onReset={() => setPassword("")} className="card flex flex-col gap-4">
      <Heading level={2} as="h1">Criar conta</Heading>
      <label className="flex flex-col gap-1 font-semibold">
        Nome
        <input className="field font-normal" name="name" autoComplete="name" maxLength={80} defaultValue={state.name} required />
      </label>
      <label className="flex flex-col gap-1 font-semibold">
        E-mail
        <input className="field font-normal" type="email" name="email" autoComplete="email" maxLength={254} defaultValue={state.email} required />
      </label>
      <PasswordInput label="Senha" name="password" autoComplete="new-password" value={password} onChange={setPassword} />
      <ul className="space-y-1 text-[0.8125rem]">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          const Icon = ok ? Check : Circle;
          return (
            <li key={rule.id} className={`flex items-center gap-2 ${ok ? "text-positive" : "text-ink-muted"}`}>
              <Icon aria-hidden className="size-4" />
              {rule.label}
              <span className="sr-only">{ok ? "(cumprida)" : "(falta)"}</span>
            </li>
          );
        })}
      </ul>
      <PasswordInput label="Repita a senha" name="confirmation" autoComplete="new-password" />
      {state.error && (
        <p role="alert" className="text-negative">
          {state.error}
        </p>
      )}
      <button className="button-primary" disabled={pending}>
        {pending ? "Criando…" : "Criar conta"}
      </button>
      <p className="text-center text-ink-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-semibold text-brand underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
