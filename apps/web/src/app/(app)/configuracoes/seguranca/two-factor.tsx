"use client";

import { Heading } from "@/components/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ActionButton } from "@/components/action-button";
import { confirmTwoFactor, removeTwoFactor, startTwoFactor, type TwoFactorStart } from "./actions";

/** A verificação em duas etapas: um aplicativo de códigos (Google Authenticator, Authy, 1Password…). */
export function TwoFactor({ factors }: { factors: { id: string }[] }) {
  const router = useRouter();
  const [start, setStart] = useState<TwoFactorStart>();
  const [feedback, setFeedback] = useState<{ error?: string; notice?: string }>({});
  const [pending, startTransition] = useTransition();
  const on = factors.length > 0;

  return (
    <section aria-labelledby="duas-etapas" className="card flex flex-col gap-3">
      <Heading level={2} id="duas-etapas">
        Verificação em duas etapas
      </Heading>
      <p className="text-ink-muted">
        Além da senha, ao entrar você digita um código de 6 números de um aplicativo no celular. É uma
        camada a mais para proteger a sua conta.
      </p>

      {on && !start && (
        <>
          <p role="status" className="font-semibold text-positive">
            Ligada.
          </p>
          <ActionButton
            action={async () => {
              const result = await removeTwoFactor(factors[0]!.id);
              if (!result.error) router.refresh();
              return result;
            }}
            question="Desligar a verificação em duas etapas?"
            className="button-ghost self-start"
          >
            Desligar
          </ActionButton>
        </>
      )}

      {!on && !start?.factorId && (
        <>
          <button
            type="button"
            className="button-primary self-start"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setFeedback({});
                const result = await startTwoFactor();
                if (result.error) setFeedback({ error: result.error });
                else setStart(result);
              })
            }
          >
            {pending ? "Um instante…" : "Ligar"}
          </button>
        </>
      )}

      {start?.factorId && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const code = String(new FormData(event.currentTarget).get("code") ?? "");
            startTransition(async () => {
              const result = await confirmTwoFactor(start.factorId!, code);
              setFeedback(result);
              if (!result.error) {
                setStart(undefined);
                router.refresh();
              }
            });
          }}
        >
          <ol className="list-decimal space-y-2 pl-5">
            <li>Abra o aplicativo de códigos e adicione uma conta lendo este QR code.</li>
          </ol>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={start.qr} alt="QR code para o aplicativo de códigos" width={176} height={176} className="rounded-md bg-white p-2" />
          <p className="text-[0.8125rem] text-ink-muted">
            Sem câmera? Digite este código no aplicativo: <span className="font-semibold break-all select-all">{start.secret}</span>
          </p>
          <label className="flex flex-col gap-1 font-semibold">
            Código de 6 números
            <input className="field font-normal tracking-widest" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
          </label>
          <button className="button-primary self-start" disabled={pending}>
            {pending ? "Conferindo…" : "Confirmar e ligar"}
          </button>
        </form>
      )}

      {feedback.error && (
        <p role="alert" className="text-negative">
          {feedback.error}
        </p>
      )}
      {feedback.notice && (
        <p role="status" className="font-semibold text-positive">
          {feedback.notice}
        </p>
      )}
    </section>
  );
}
