"use client";

import { Heading } from "@/components/ui";
import { useEffect, useState, useTransition } from "react";
import {
  currentSubscription,
  isAppleMobile,
  pushSupported,
  serialize,
  subscribeDevice,
  unsubscribeDevice,
} from "@/lib/push/client";
import { forgetDevice, saveDevice, sendTestNotification } from "./actions";

type Status = "checking" | "on" | "off" | "denied" | "unsupported" | "apple";

export function DevicePanel({ publicKey }: { publicKey: string }) {
  const [status, setStatus] = useState<Status>("checking");
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let alive = true;
    void (async () => {
      let next: Status = "off";
      if (!pushSupported()) next = isAppleMobile() ? "apple" : "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else {
        const subscription = await currentSubscription().catch(() => null);
        // Regrava: o servidor pode ter perdido, ou o aparelho ter sido de outra conta.
        if (subscription && !(await saveDevice(serialize(subscription))).error) next = "on";
      }
      if (alive) setStatus(next);
    })();
    return () => {
      alive = false;
    };
  }, []);

  function run(work: () => Promise<void>) {
    setFeedback({});
    startTransition(async () => {
      try {
        await work();
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setFeedback({ error: "Não consegui falar com o serviço de avisos deste navegador. Confira a internet." });
      }
    });
  }

  const activate = () =>
    run(async () => {
      const subscription = await subscribeDevice(publicKey);
      if (subscription === "denied") {
        setStatus(Notification.permission === "denied" ? "denied" : "off");
        return;
      }
      const result = await saveDevice(serialize(subscription));
      if (result.error) {
        await subscription.unsubscribe();
        return setFeedback(result);
      }
      setStatus("on");
    });

  const deactivate = () =>
    run(async () => {
      const endpoint = await unsubscribeDevice();
      if (endpoint) setFeedback(await forgetDevice(endpoint));
      setStatus("off");
    });

  const test = () =>
    run(async () => {
      const subscription = await currentSubscription();
      const result = await sendTestNotification(subscription?.endpoint ?? "");
      setFeedback(result.error ? result : { success: "Aviso de teste enviado." });
    });

  return (
    <section className="card flex flex-col items-start gap-3">
      <Heading level={2}>Neste aparelho</Heading>
      {status === "checking" && <p className="text-ink-muted">Verificando…</p>}
      {status === "unsupported" && <p>Este navegador não recebe avisos com o app fechado.</p>}
      {status === "apple" && (
        <p>
          No iPhone e no iPad (iOS 16.4 ou mais novo), primeiro adicione a Aurevo à Tela de Início:
          toque em Compartilhar e depois em “Adicionar à Tela de Início”. Abra por lá e volte a esta
          tela.
        </p>
      )}
      {status === "denied" && (
        <p>
          Os avisos estão bloqueados para a Aurevo neste navegador. Libere nas configurações do site
          ou do aparelho e volte aqui.
        </p>
      )}
      {status === "off" && (
        <>
          <p className="text-ink-muted">
            Quer ser avisado antes de uma conta vencer? O aviso chega mesmo com o app fechado.
          </p>
          <button type="button" onClick={activate} disabled={pending} className="button-primary">
            {pending ? "Ativando…" : "Ativar avisos neste aparelho"}
          </button>
        </>
      )}
      {status === "on" && (
        <>
          <p className="font-semibold text-positive">Avisos ativados neste aparelho.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={test} disabled={pending} className="button-primary">
              Enviar aviso de teste
            </button>
            <button type="button" onClick={deactivate} disabled={pending} className="button-ghost">
              Desativar neste aparelho
            </button>
          </div>
        </>
      )}
      {feedback.error && (
        <p role="alert" className="text-negative">
          {feedback.error}
        </p>
      )}
      {feedback.success && status !== "off" && (
        <p role="status" className="text-ink-muted">
          {feedback.success}
        </p>
      )}
    </section>
  );
}
