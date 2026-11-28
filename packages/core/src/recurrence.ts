/** Teto de segurança para datas muito antigas digitadas por engano. */
const MAX_OCCURRENCES = 120;

/**
 * Mesmo dia no mês seguinte. `anchorDay` é o dia combinado: uma conta do dia 31 cai no
 * último dia dos meses curtos e volta ao 31 depois. O banco repete esta regra ao pagar.
 */
export function nextMonthlyDay(day: string, anchorDay: number): string {
  const [year, month] = day.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(anchorDay, lastDay))).toISOString().slice(0, 10);
}

export const TASK_REPEATS = {
  daily: "Todo dia",
  weekly: "Toda semana",
  monthly: "Todo mês",
} as const;

export type TaskRepeat = keyof typeof TASK_REPEATS;

const DAY_MS = 86_400_000;
const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`);

/**
 * Próxima data de uma tarefa repetida: a primeira depois do prazo e também depois do dia em
 * que foi concluída. Diferente das contas, repetições perdidas não se acumulam.
 * O banco repete esta regra em set_item_done.
 */
export function nextTaskDay(
  dueDay: string,
  repeat: TaskRepeat,
  anchorDay: number,
  doneDay: string,
): string {
  const after = doneDay > dueDay ? doneDay : dueDay;
  if (repeat === "monthly") {
    let day = nextMonthlyDay(dueDay, anchorDay);
    while (day <= after) day = nextMonthlyDay(day, anchorDay);
    return day;
  }
  const step = repeat === "weekly" ? 7 : 1;
  const steps = Math.floor((toTime(after) - toTime(dueDay)) / DAY_MS / step) + 1;
  return new Date(toTime(dueDay) + steps * step * DAY_MS).toISOString().slice(0, 10);
}

/** Quantos vencimentos de uma conta mensal em aberto caem até `until`, inclusive. */
export function occurrencesUntil(dueDay: string, anchorDay: number, until: string): number {
  let count = 0;
  for (let day = dueDay; day <= until && count < MAX_OCCURRENCES; count++) {
    day = nextMonthlyDay(day, anchorDay);
  }
  return count;
}
