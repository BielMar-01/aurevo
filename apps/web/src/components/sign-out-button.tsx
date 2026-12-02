"use client";

import { LogOut } from "lucide-react";
import { useState, useTransition } from "react";
import { forgetDevice } from "@/app/(app)/avisos/actions";
import { signOut } from "@/app/(auth)/actions";
import { clearLocalData, hasActiveWorkout, pendingCount } from "@/lib/offline/store";
import { rememberToResume, unsubscribeDevice } from "@/lib/push/client";

interface Props {
  /** menu: no menu lateral, com ícone. */
  variant?: "button" | "menu";
  compact?: boolean;
}

/** RN-106: sair apaga os dados e a fila deste aparelho. */
export function SignOutButton({ variant = "button", compact = false }: Props) {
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
    if (
      (await hasActiveWorkout().catch(() => false)) &&
      !window.confirm(
        "Há um treino em andamento neste aparelho. Se sair agora, ele será perdido. Sair mesmo assim?",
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

  const text = pending ? "Saindo…" : "Sair da conta";
  const menu = variant === "menu";

  return (
    <div>
      <button
        type="button"
        onClick={() => void leave()}
        disabled={pending}
        title={menu && compact ? text : undefined}
        className={
          menu
            ? `flex min-h-11 w-full items-center justify-center gap-3 rounded-md text-on-brand-deep-muted ${compact ? "" : "lg:justify-start lg:px-4"}`
            : "button-ghost gap-2"
        }
      >
        <LogOut aria-hidden className="size-5" strokeWidth={1.75} />
        <span className={menu ? `sr-only ${compact ? "" : "lg:not-sr-only"}` : undefined}>{text}</span>
      </button>
      {error && (
        <p role="alert" className={`mt-2 text-[0.8125rem] ${menu ? "text-aura" : "text-negative"}`}>
          {error}
        </p>
      )}
    </div>
  );
}
