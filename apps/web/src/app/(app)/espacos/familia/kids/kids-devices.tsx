"use client";

import { useState, useTransition } from "react";
import { createPairing, type Pairing } from "./actions";

/** O código aparece só aqui e agora: o banco guarda apenas o resumo dele. */
export function PairingCode({ memberId, name }: { memberId: string; name: string }) {
  const [pairing, setPairing] = useState<Pairing>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function generate() {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await createPairing(memberId);
        setPairing(result.pairing);
        setError(result.error);
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setError("Sem conexão. Esta parte precisa de internet.");
      }
    });
  }

  return (
    <div className="mt-2 flex flex-col items-start gap-2">
      <button type="button" onClick={generate} disabled={pending} className="button-ghost">
        {pairing ? "Gerar outro código" : `Gerar código para o aparelho de ${name}`}
      </button>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
      {pairing && (
        <div role="status" className="flex flex-col gap-2">
          <p data-pairing className="font-display text-3xl font-semibold tracking-widest">
            {pairing.code.slice(0, 4)}-{pairing.code.slice(4)}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pairing.qr} alt="QR code para conectar o aparelho" width={220} height={220} className="rounded-md bg-white" />
          <p className="text-[0.8125rem] text-ink-muted">
            No aparelho da criança, aponte a câmera para o QR ou abra {pairing.address} e digite o
            código. Ele vale por 10 minutos e funciona uma vez só. Não mande para ninguém.
          </p>
        </div>
      )}
    </div>
  );
}
