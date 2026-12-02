"use client";

import { PASSWORD_RULES } from "@aurevo/core";
import { Check, Circle } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { PasswordInput } from "@/components/password-input";
import { changeEmail, changePassword } from "./actions";

export function AccountForms({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  return (
    <>
      <section aria-labelledby="trocar-senha" className="card flex flex-col gap-3">
        <h2 id="trocar-senha" className="font-display text-2xl font-semibold">
          Trocar a senha
        </h2>
        <ActionForm
          submitLabel="Trocar a senha"
          successMessage="Senha trocada. Os outros aparelhos vão pedir a senha nova."
          action={async (form) => {
            const result = await changePassword(form);
            if (!result.error) setPassword("");
            return result;
          }}
        >
          <PasswordInput label="Senha de agora" name="current" autoComplete="current-password" />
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
          <PasswordInput label="Repita a senha nova" name="confirmation" autoComplete="new-password" />
        </ActionForm>
      </section>

      <section aria-labelledby="trocar-email" className="card flex flex-col gap-3">
        <h2 id="trocar-email" className="font-display text-2xl font-semibold">
          Trocar o e-mail
        </h2>
        <p className="text-ink-muted">
          E-mail de agora: <strong className="break-all text-ink">{email}</strong>. Enviamos um link para o endereço novo, e a troca só vale
          depois que você o abrir.
        </p>
        <ActionForm submitLabel="Enviar o link" successMessage="Enviamos um link de confirmação. O e-mail só muda depois que você abri-lo." action={changeEmail}>
          <label className="flex flex-col gap-1 font-semibold">
            E-mail novo
            <input className="field font-normal" type="email" name="email" autoComplete="email" required />
          </label>
        </ActionForm>
      </section>
    </>
  );
}
