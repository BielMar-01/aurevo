"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Field } from "@/components/fields";
import { clearKidsData } from "@/lib/offline/kids-store";
import { clearLocalData } from "@/lib/offline/store";
import { rememberToResume, unsubscribeDevice } from "@/lib/push/client";
import { pairDevice } from "./actions";

export function PairForm() {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // O QR code traz o código depois do "#", que não é enviado ao servidor junto do endereço.
    const code = window.location.hash.slice(1);
    const field = input.current?.querySelector("input");
    if (code && field) field.value = decodeURIComponent(code);
  }, []);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await pairDevice(values);
        if (result.error) return setError(result.error);
        // Nada do que alguém usou antes neste aparelho continua nele.
        clearKidsData();
        rememberToResume(false);
        await unsubscribeDevice().catch(() => {});
        await clearLocalData().catch(() => {});
        window.history.replaceState(null, "", window.location.pathname);
        // Recarga completa de propósito: o aparelho passa a ser o da criança.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/kids");
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setError("Para conectar, é preciso estar com internet.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="card flex flex-col gap-3">
      <div ref={input}>
        <Field
          label="Código"
          name="code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          required
        />
      </div>
      <button className="button-primary min-h-14" disabled={pending}>
        {pending ? "Conectando…" : "Conectar este aparelho"}
      </button>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
    </form>
  );
}
