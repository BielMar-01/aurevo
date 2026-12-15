/** Os formatos das linhas de Dinheiro que o servidor entrega às telas. */
import {
  type AccountKind,
  type BillRule,
  type CardInvoices,
  type FutureInvoice,
  type Goal,
  type SharedSpace,
} from "@aurevo/core";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** No cartão, tudo o que se deve (negativo), parcelas futuras inclusive. */
  balanceCents: number;
  closingDay: number | null;
  dueDay: number | null;
  limitCents: number | null;
  archived: boolean;
  /** Cartão adicional: a fatura e o limite são do principal. */
  parentId: string | null;
  /** O valor inicial: no cartão, a dívida do começo, com o sinal trocado (negativo). */
  openingCents: number;
}

export interface CardAccount extends Account {
  /** null quando o dia de fechamento não foi informado. */
  invoices: CardInvoices | null;
  /** O que pesa no dinheiro livre: o devido sem as parcelas dos meses seguintes. */
  dueThisMonthCents: number;
  /** Tudo o que se deve, somando os adicionais (negativo). */
  totalCents: number;
  additional: Account[];
  /** O que já está comprometido nas faturas depois da aberta. */
  forecast: FutureInvoice[];
}

export interface Bill {
  id: string;
  title: string;
  amountCents: number;
  dueDay: string;
  category: string;
  /** Como se repete; null quando é de uma vez só. */
  rule: BillRule | null;
  /** Dinheiro que vai entrar, não conta a pagar. */
  income: boolean;
  paused: boolean;
  /** Preenchidos quando os vencimentos seguintes ainda não existem e precisam ser contados. */
  projected: BillRule | null;
  repeatDay: number | null;
  /** Conta da casa: onde está compartilhada; null quando é só minha. */
  space: SharedSpace | null;
  /** Quem paga: é no dinheiro livre dessa pessoa que a conta pesa. */
  payerId: string | null;
  /** Criada por mim: só quem criou muda quem vê. */
  mine: boolean;
  canDelete: boolean;
  /** Quantos vencimentos entram no dinheiro livre, dentro do período. */
  timesInPeriod: number;
}

export interface GoalRow extends Goal {
  id: string;
  name: string;
  /** Preenchido numa meta compartilhada. Nela, `monthlyCents` e `monthCents` são os meus. */
  shared: {
    space: SharedSpace;
    mySavedCents: number;
    plannedCents: number;
    canDelete: boolean;
    mine: boolean;
  } | null;
}

export interface TransactionRow {
  id: string;
  kind: "income" | "expense" | "transfer" | "reimbursement";
  amount_cents: number;
  occurred_on: string;
  category: string | null;
  description: string | null;
  split: { with: string; other_cents: number } | null;
  account_id: string;
  transfer_id: string | null;
  bill_id: string | null;
  couple_space_id: string | null;
  installment_group: string | null;
  installment_no: number | null;
  installment_count: number | null;
  refund_of: string | null;
  receivable_id: string | null;
  settlement_id: string | null;
}

export const TRANSACTION_COLUMNS =
  "id, kind, amount_cents, occurred_on, category, description, split, account_id, transfer_id, bill_id, couple_space_id, installment_group, installment_no, installment_count, refund_of, receivable_id, settlement_id";

/** Faturas fechadas só dependem do que veio depois do último fechamento. */
export const CARD_HISTORY_DAYS = 62;
