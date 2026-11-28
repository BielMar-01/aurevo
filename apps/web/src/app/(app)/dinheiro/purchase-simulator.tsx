"use client";

import { formatBRL, MAX_INSTALLMENTS, parseBRL, simulatePurchase } from "@aurevo/core";
import { useState } from "react";
import { MoneyField, SelectField } from "@/components/fields";

const OPTIONS = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => ({
  value: String(i + 1),
  label: i === 0 ? "À vista" : `${i + 1}x`,
}));

/** RN-076: a conta é feita no aparelho; nada é enviado nem gravado. */
export function PurchaseSimulator({ freeCents }: { freeCents: number }) {
  const [amount, setAmount] = useState("");
  const [installments, setInstallments] = useState("1");
  const cents = parseBRL(amount);
  const count = Number(installments);
  const result =
    cents !== null && cents > 0 ? simulatePurchase(freeCents, cents, count) : null;

  return (
    <section className="card">
      <h2 className="font-display text-2xl font-bold">Posso comprar?</h2>
      <p className="mt-1 text-ink-muted">Simulação: nada é salvo.</p>
      <div className="mt-3 grid grid-cols-[3fr_2fr] gap-3">
        <MoneyField label="Valor (R$)" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <SelectField
          label="Parcelas"
          options={OPTIONS}
          value={installments}
          onChange={(e) => setInstallments(e.target.value)}
        />
      </div>
      <div role="status">
        {result && (
          <>
            {/* Não caber é um aviso, não um erro: sem vermelho (RN-069). */}
            <p
              className={`mt-3 inline-block rounded-full px-4 py-1 font-semibold ${result.fits ? "bg-brand-soft text-brand-soft-ink" : "bg-warning-soft text-warning"}`}
            >
              {result.fits ? "Cabe neste mês" : "Não cabe neste mês"}
            </p>
            <p className="mt-2">
              {count === 1
                ? "À vista, "
                : `Em ${count}x de ${result.evenSplit ? "" : "até "}${formatBRL(result.installmentCents)}, só a parcela pesa neste mês: `}
              {result.fits ? (
                <>
                  o dinheiro livre fica em <strong>{formatBRL(result.resultCents)}</strong>.
                </>
              ) : (
                <>
                  faltariam <strong>{formatBRL(-result.resultCents)}</strong>.
                </>
              )}
              {count > 1 && ` Você assume ${formatBRL(result.totalCents)} em ${count} parcelas.`}
            </p>
            {count > 1 && (
              <p className="mt-1 text-[13px] text-ink-muted">
                Não considera juros nem prevê os próximos meses.
              </p>
            )}
          </>
        )}
        {amount.trim() !== "" && cents === null && (
          <p className="mt-3 text-ink-muted">Escreva o valor assim: 1.400,00</p>
        )}
      </div>
    </section>
  );
}
