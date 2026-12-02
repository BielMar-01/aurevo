"use client";

import { PASSWORD_RULES } from "@aurevo/core";
import { Check, Circle } from "lucide-react";
import { useActionState, useState } from "react";
import { PasswordInput } from "@/components/password-input";
import { setNewPassword } from "../actions";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(setNewPassword, {});
  const [password, setPassword] = useState("");

  return (
    <form action={action} className="card flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold">Escolha uma senha nova</h1>
      <PasswordInput label="Senha nova" name="password" autoComplete="new-password" value={password} onChange={setPassword} />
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
        {pending ? "Salvando…" : "Salvar a senha nova"}
      </button>
    </form>
  );
}
