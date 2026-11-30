"use client";

import { formatBRL, MAX_INSTALLMENTS, parseBRL, purchaseOutlook, simulatePurchase } from "@aurevo/core";
import { useState } from "react";
import { Field, MoneyField, SelectField } from "@/components/fields";

const OPTIONS = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => ({
  value: String(i + 1),
  label: i === 0 ? "À vista" : `${i + 1}x`,
}));
const MIN_MONTHS = 6;

interface Props {
  freeCents: number;
  /** Os próximos meses, com o que já está assumido em cada um. */
  months: { month: string; committedCents: number; expectedIncomeCents: number }[];
  /** Média dos 3 meses anteriores; zero quando não há histórico. */
  averageIncomeCents: number;
}

const monthLabel = (month: string) =>
  new Date(`${month}T12:00:00Z`).toLocaleDateString("pt-BR", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });

function Outlook({
  months,
  averageIncomeCents,
  installmentCents,
  installments,
}: Omit<Props, "freeCents"> & { installmentCents: number; installments: number }) {
  // Sem histórico, a renda é o que a pessoa anotou como esperado em cada mês.
  const useExpected = averageIncomeCents === 0;
  const shown = months.slice(0, Math.max(MIN_MONTHS, Math.min(installments - 1, months.length)));
  if (useExpected && shown.every((m) => m.expectedIncomeCents === 0)) {
    return (
      <p className="mt-2 text-[13px] text-ink-muted">
        Para estimar os próximos meses, registre receitas ou anote em “Receitas esperadas”.
      </p>
    );
  }
  const rows = shown.map((month, index) => {
    const income = useExpected ? month.expectedIncomeCents : averageIncomeCents;
    const all = purchaseOutlook(income, shown, installmentCents, installments);
    return all[index]!;
  });
  const short = rows.filter((row) => row.leftCents < 0).length;

  return (
    <details className="mt-2">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
        Próximos meses (estimativa){short > 0 && `: ${short} no aperto`}
      </summary>
      <table className="w-full text-[13px]">
        <thead className="text-left text-ink-muted">
          <tr>
            <th className="py-1 font-semibold">Mês</th>
            <th className="py-1 text-right font-semibold">Já assumido</th>
            <th className="py-1 text-right font-semibold">Parcela</th>
            <th className="py-1 text-right font-semibold">Sobra</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((row) => (
            <tr key={row.month} className="border-t border-line">
              <td className="py-1">{monthLabel(row.month)}</td>
              <td className="py-1 text-right">{formatBRL(row.committedCents)}</td>
              <td className="py-1 text-right">{formatBRL(row.newCents)}</td>
              <td className={`py-1 text-right font-semibold ${row.leftCents < 0 ? "text-warning" : ""}`}>
                {formatBRL(row.leftCents)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[13px] text-ink-muted">
        {useExpected
          ? "Renda: as receitas esperadas de cada mês."
          : `Renda: a média dos últimos meses, ${formatBRL(averageIncomeCents)}.`}{" "}
        “Já assumido” soma contas, compras com data futura, orçamentos e aportes de metas. Não é o
        dinheiro livre.
      </p>
    </details>
  );
}

/** RN-076: a conta é feita no aparelho; nada é enviado nem gravado. */
export function PurchaseSimulator({ freeCents, months, averageIncomeCents }: Props) {
  const [amount, setAmount] = useState("");
  const [installments, setInstallments] = useState("1");
  const [interest, setInterest] = useState("");
  const cents = parseBRL(amount);
  const count = Number(installments);
  const rate = interest.trim() === "" ? 0 : Number(interest.replace(",", "."));
  const badRate = count > 1 && !(rate >= 0 && rate <= 30);
  const result =
    cents !== null && cents > 0 && !badRate ? simulatePurchase(freeCents, cents, count, rate) : null;

  return (
    <section className="card">
      <h2 className="font-display text-2xl font-semibold">Posso comprar?</h2>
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
      {count > 1 && (
        <div className="mt-3">
          <Field
            label="Juros ao mês, em % (opcional)"
            inputMode="decimal"
            placeholder="0"
            autoComplete="off"
            value={interest}
            onChange={(e) => setInterest(e.target.value)}
          />
        </div>
      )}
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
              {cents !== null && result.totalCents > cents && ` Os juros somam ${formatBRL(result.totalCents - cents)}.`}
            </p>
          </>
        )}
        {amount.trim() !== "" && cents === null && (
          <p className="mt-3 text-ink-muted">Escreva o valor assim: 1.400,00</p>
        )}
        {badRate && <p className="mt-3 text-ink-muted">Os juros vão de 0 a 30% ao mês.</p>}
      </div>
      {result && (
        <Outlook
          months={months}
          averageIncomeCents={averageIncomeCents}
          installmentCents={result.installmentCents}
          installments={count}
        />
      )}
    </section>
  );
}
