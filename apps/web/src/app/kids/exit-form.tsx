"use client";

import { useState, useTransition } from "react";
import { Field } from "@/components/fields";
import { exitWithPassword, exitWithPin } from "./actions";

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
        const result = await (forgot ? exitWithPassword : exitWithPin)(secret);
        if (result.error) {
          form.reset();
          return setError(result.error);
        }
        // Recarga completa de propósito: volta ao modo adulto do zero.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/espacos/familia/kids");
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setError("Sem internet.");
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
          className="min-h-11 text-[13px] font-semibold text-ink-muted underline"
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
