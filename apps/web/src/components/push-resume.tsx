"use client";

import { useEffect } from "react";
import { saveDevice } from "@/app/(app)/avisos/actions";
import { rememberToResume, serialize, shouldResume, subscribeDevice } from "@/lib/push/client";

/** Religa os avisos que o modo criança desligou, quando o adulto volta. */
export function PushResume({ publicKey }: { publicKey: string | undefined }) {
  useEffect(() => {
    // Só com a permissão já dada: aqui não há toque, e nada deve ser perguntado.
    if (!publicKey || !shouldResume() || Notification.permission !== "granted") return;
    void (async () => {
      const subscription = await subscribeDevice(publicKey);
      if (subscription === "denied") return;
      if (!(await saveDevice(serialize(subscription))).error) rememberToResume(false);
    })().catch(() => {});
  }, [publicKey]);
  return null;
}
