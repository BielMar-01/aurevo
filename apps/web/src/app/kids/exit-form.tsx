"use client";

import { useState, useTransition } from "react";
import { ActionButton } from "@/components/action-button";
import { Field } from "@/components/fields";
import { clearKidsData, syncKids } from "@/lib/offline/kids-store";
import { forgetOfflineShell } from "@/lib/offline/service-worker";
import { disconnectDevice, exitWithPassword, exitWithPin } from "./actions";

/** A tela guardada e os dados da criança saem do aparelho antes de seguir. */
async function leave(to: string) {
  clearKidsData();
  await forgetOfflineShell().catch(() => {});
  // Recarga completa de propósito: começa do zero.
  window.location.assign(to);
}

export function ExitKids() {
  const [error, setError] = useState<string>();
  const [forgot, setForgot] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const secret = String(new FormData(form).get("secret") ?? "");
    setError(undefined);
    startTransition(async () => {
      try {
        // O que a criança marcou sem internet vai antes de o aparelho voltar ao adulto.
        await syncKids();
        const result = await (forgot ? exitWithPassword : exitWithPin)(secret);
        if (result.error) {
          form.reset();
          return setError(result.error);
        }
        await leave("/espacos/familia/kids");
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setError("Para sair, é preciso estar com internet.");
      }
    });
  }

  return (
    <details className="mt-8">
      <summary className="flex min-h-14 cursor-pointer items-center justify-center font-semibold text-ink-muted">
        Sou responsável
      </summary>
      <form onSubmit={submit} className="card mt-2 flex flex-col gap-3">
        {forgot ? (
          <Field key="password" label="Senha da conta" name="secret" type="password" autoComplete="off" required />
        ) : (
          <Field key="pin" label="PIN" name="secret" type="password" inputMode="numeric" maxLength={4} autoComplete="off" required />
        )}
        <button className="button-primary min-h-14" disabled={pending}>
          Voltar ao modo adulto
        </button>
        <button
          type="button"
          onClick={() => {
            setForgot(!forgot);
            setError(undefined);
          }}
          className="min-h-11 text-[0.8125rem] font-semibold text-ink-muted underline"
        >
          {forgot ? "Usar o PIN" : "Esqueci o PIN"}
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

/** No aparelho da criança não há conta para voltar: desligar leva à tela de entrada. */
export function DisconnectDevice() {
  return (
    <details className="mt-8">
      <summary className="flex min-h-14 cursor-pointer items-center justify-center font-semibold text-ink-muted">
        Sou responsável
      </summary>
      <div className="card mt-2 flex flex-col gap-3">
        <p className="text-ink-muted">
          Este aparelho só mostra as missões. Você também pode desligá-lo pela sua conta, em Modo Kids.
        </p>
        <ActionButton
          action={async () => {
            await syncKids();
            const result = await disconnectDevice();
            if (!result.error) await leave("/entrar");
            return result;
          }}
          question="Desconectar este aparelho? Para usar de novo, será preciso um novo código."
          className="button-ghost min-h-14"
        >
          Desconectar este aparelho
        </ActionButton>
      </div>
    </details>
  );
}
