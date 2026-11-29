"use client";

import { useState, useTransition } from "react";
import { CheckField, Field } from "@/components/fields";
import { clearLocalData } from "@/lib/offline/store";
import { deleteAccount } from "./actions";

export function DeleteAccount() {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    if (!password) return setError("Digite a sua senha.");
    if (!new FormData(event.currentTarget).get("exported")) {
      return setError("Marque que já guardou uma cópia ou que não precisa dela.");
    }
    if (!window.confirm("Excluir a conta agora? Não dá para desfazer.")) return;
    setError(undefined);
    startTransition(async () => {
      let result;
      try {
        result = await deleteAccount(password);
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        return setError("Sem conexão. Esta parte precisa de internet.");
      }
      if (result.error) return setError(result.error);
      await clearLocalData().catch(() => {});
      // Recarga completa de propósito: nada da conta pode ficar na memória.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/entrar?aviso=conta-excluida");
    });
  }

  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-ink-muted">
        Excluir minha conta
      </summary>
      <form onSubmit={submit} className="card mt-2 flex flex-col gap-3">
        <p>
          Isto apaga de vez suas tarefas e listas só suas, hábitos, contas, lançamentos e o que
          estava no acerto do casal.
        </p>
        <p>
          Tarefas e listas que você compartilhou continuam no espaço, como de um “ex-membro”.
        </p>
        {/* RN-004: antes de apagar, a pessoa pode levar tudo. */}
        <a href="/api/export" download className="button-ghost self-start">
          Baixar meus dados
        </a>
        <CheckField label="Já guardei uma cópia dos meus dados, ou não preciso dela" name="exported" />
        <Field
          label="Sua senha, para confirmar"
          type="password"
          name="password"
          autoComplete="current-password"
        />
        <button className="button-ghost text-negative" disabled={pending}>
          {pending ? "Excluindo…" : "Excluir conta para sempre"}
        </button>
        {error && (
          <p role="alert" className="text-negative">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
