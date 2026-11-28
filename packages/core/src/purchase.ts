import { assertCents } from "./money";

export const MAX_INSTALLMENTS = 24;

export interface PurchaseSimulation {
  /** Maior parcela: quando a divisão não é exata, não subestima o impacto. */
  installmentCents: number;
  /** A divisão é exata, então todas as parcelas têm o mesmo valor. */
  evenSplit: boolean;
  /** Dinheiro livre depois do impacto deste mês. */
  resultCents: number;
  fits: boolean;
  totalCents: number;
}

/** RN-076: à vista pesa o valor todo; parcelado, só a parcela. Não grava nada. */
export function simulatePurchase(
  freeCents: number,
  totalCents: number,
  installments: number,
): PurchaseSimulation {
  assertCents(freeCents, "freeCents");
  assertCents(totalCents, "totalCents");
  if (totalCents <= 0) throw new RangeError("totalCents deve ser maior que zero");
  if (!Number.isInteger(installments) || installments < 1 || installments > MAX_INSTALLMENTS) {
    throw new RangeError("installments fora do intervalo");
  }
  const installmentCents = Math.ceil(totalCents / installments);
  const resultCents = freeCents - installmentCents;
  return {
    installmentCents,
    evenSplit: totalCents % installments === 0,
    resultCents,
    fits: resultCents >= 0,
    totalCents,
  };
}
