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

/**
 * Parcela com juros ao mês (tabela Price), arredondada para cima.
 * `monthlyRate` é a taxa em porcentagem: 2.5 quer dizer 2,5% ao mês.
 */
export function installmentWithInterest(
  totalCents: number,
  installments: number,
  monthlyRate: number,
): number {
  const rate = monthlyRate / 100;
  if (rate === 0) return Math.ceil(totalCents / installments);
  return Math.ceil((totalCents * rate) / (1 - (1 + rate) ** -installments));
}

export interface MonthOutlook {
  /** AAAA-MM-01 */
  month: string;
  /** Contas, parcelas já assumidas, orçamentos e aportes planejados do mês. */
  committedCents: number;
}

/**
 * Quanto sobraria em cada mês seguinte com a nova parcela: renda média menos o que já está
 * comprometido. É estimativa, não o dinheiro livre.
 */
export function purchaseOutlook(
  averageIncomeCents: number,
  months: MonthOutlook[],
  installmentCents: number,
  installments: number,
) {
  return months.map(({ month, committedCents }, index) => {
    // A 1ª parcela já pesa no mês atual.
    const newCents = index + 1 < installments ? installmentCents : 0;
    return { month, committedCents, newCents, leftCents: averageIncomeCents - committedCents - newCents };
  });
}

/** RN-076: à vista pesa o valor todo; parcelado, só a parcela. Não grava nada. */
export function simulatePurchase(
  freeCents: number,
  totalCents: number,
  installments: number,
  monthlyRate = 0,
): PurchaseSimulation {
  assertCents(freeCents, "freeCents");
  assertCents(totalCents, "totalCents");
  if (totalCents <= 0) throw new RangeError("totalCents deve ser maior que zero");
  if (!Number.isInteger(installments) || installments < 1 || installments > MAX_INSTALLMENTS) {
    throw new RangeError("installments fora do intervalo");
  }
  if (!(monthlyRate >= 0 && monthlyRate <= 30)) throw new RangeError("juros fora do intervalo");
  // À vista não tem juros.
  const rate = installments > 1 ? monthlyRate : 0;
  const installmentCents = installmentWithInterest(totalCents, installments, rate);
  const paidCents = rate > 0 ? installmentCents * installments : totalCents;
  const resultCents = freeCents - installmentCents;
  return {
    installmentCents,
    evenSplit: rate > 0 || totalCents % installments === 0,
    resultCents,
    fits: resultCents >= 0,
    totalCents: paidCents,
  };
}
