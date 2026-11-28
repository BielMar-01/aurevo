/** RN-078: alertas que sempre dizem o motivo. */
import { formatBRL } from "./money";

export const ALERT_TYPES = {
  bill: "Conta vencendo",
  card_limit: "Fatura perto do limite",
  free_money: "Dinheiro livre baixo",
  goal: "Meta atrasada",
  unusual: "Gasto fora do comum",
} as const;

export type AlertType = keyof typeof ALERT_TYPES;

export interface Alert {
  type: AlertType;
  /** Distingue alertas do mesmo tipo. */
  key: string;
  message: string;
}

const BILL_DAYS = 3;
const CARD_LIMIT_PERCENT = 70;
const UNUSUAL_FACTOR = 2;
/** Com poucos registros, a média não diz o que é comum. */
const UNUSUAL_MIN_HISTORY = 3;

const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const dayMonth = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

export interface AlertInput {
  today: string;
  muted: readonly string[];
  bills: { id: string; title: string; dueDay: string; amountCents: number }[];
  /** Cartões com limite cadastrado; `invoiceCents` é a fatura fechada mais a aberta. */
  cards: { id: string; name: string; invoiceCents: number; limitCents: number }[];
  freeCents: number;
  safetyMarginCents: number;
  lateGoals: { id: string; name: string; deadline: string }[];
  /** Despesas recentes e o histórico para comparar. */
  expenses: { id: string; day: string; category: string; cents: number; title: string }[];
}

export function buildAlerts(input: AlertInput): Alert[] {
  const alerts: Alert[] = [];

  for (const bill of input.bills) {
    if (bill.dueDay > addDays(input.today, BILL_DAYS)) continue;
    const when =
      bill.dueDay < input.today
        ? `está atrasada desde ${dayMonth(bill.dueDay)}`
        : bill.dueDay === input.today
          ? "vence hoje"
          : `vence em ${dayMonth(bill.dueDay)}`;
    alerts.push({
      type: "bill",
      key: bill.id,
      message: `${bill.title} (${formatBRL(bill.amountCents)}) ${when}.`,
    });
  }

  for (const card of input.cards) {
    if (card.invoiceCents * 100 <= card.limitCents * CARD_LIMIT_PERCENT) continue;
    const percent = Math.floor((card.invoiceCents * 100) / card.limitCents);
    alerts.push({
      type: "card_limit",
      key: card.id,
      message: `A fatura do ${card.name} está em ${percent}% do limite de ${formatBRL(card.limitCents)}.`,
    });
  }

  // O dinheiro livre já desconta a margem: negativo significa que ela está sendo usada.
  if (input.freeCents < 0) {
    const short = -input.freeCents;
    alerts.push({
      type: "free_money",
      key: "free",
      message:
        short <= input.safetyMarginCents
          ? `Você está usando ${formatBRL(short)} da sua margem de segurança.`
          : `Faltam ${formatBRL(short)} para cobrir os compromissos e a margem.`,
    });
  }

  for (const goal of input.lateGoals) {
    alerts.push({
      type: "goal",
      key: goal.id,
      message: `A meta ${goal.name} não fecha até ${dayMonth(goal.deadline)}/${goal.deadline.slice(0, 4)} no ritmo planejado.`,
    });
  }

  const recent = addDays(input.today, -7);
  for (const expense of input.expenses) {
    if (expense.day < recent || expense.day > input.today) continue;
    // Compara só com o que veio antes dos últimos dias.
    const history = input.expenses.filter(
      (e) => e.category === expense.category && e.day < recent,
    );
    if (history.length < UNUSUAL_MIN_HISTORY) continue;
    const average = history.reduce((sum, e) => sum + e.cents, 0) / history.length;
    if (expense.cents <= average * UNUSUAL_FACTOR) continue;
    alerts.push({
      type: "unusual",
      key: expense.id,
      message: `${expense.title} (${formatBRL(expense.cents)}) é mais que o dobro da sua média em ${expense.category}, ${formatBRL(Math.round(average))}.`,
    });
  }

  return alerts.filter((alert) => !input.muted.includes(alert.type));
}
