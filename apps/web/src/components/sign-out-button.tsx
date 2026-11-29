"use client";

import { useState, useTransition } from "react";
import { forgetDevice } from "@/app/(app)/avisos/actions";
import { signOut } from "@/app/(auth)/actions";
import { clearLocalData, pendingCount } from "@/lib/offline/store";
import { rememberToResume, unsubscribeDevice } from "@/lib/push/client";

/** RN-106: sair apaga os dados e a fila deste aparelho. */
export function SignOutButton() {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  async function leave() {
    // Sem rede o servidor não encerra a sessão, então nada é apagado.
    if (!navigator.onLine) return setError("Conecte-se à internet para sair da conta.");
    const waiting = await pendingCount().catch(() => 0);
    if (
      waiting > 0 &&
      !window.confirm(
        `Ações aguardando envio: ${waiting}. Se sair agora, elas serão perdidas. Sair mesmo assim?`,
      )
    ) {
      return;
    }
    // Os avisos desta conta não podem continuar chegando neste aparelho.
    rememberToResume(false);
    const endpoint = await unsubscribeDevice().catch(() => null);
    if (endpoint) await forgetDevice(endpoint).catch(() => {});
    await clearLocalData().catch(() => {});
    startTransition(() => signOut());
  }

  return (
    <div className="mt-6">
      <button type="button" onClick={() => void leave()} disabled={pending} className="button-ghost">
        {pending ? "Saindo…" : "Sair da conta"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-negative">
          {error}
        </p>
      )}
    </div>
  );
}
