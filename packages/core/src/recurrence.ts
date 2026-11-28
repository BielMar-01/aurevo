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

/** Quantos vencimentos de uma conta mensal em aberto caem até `until`, inclusive. */
export function occurrencesUntil(dueDay: string, anchorDay: number, until: string): number {
  let count = 0;
  for (let day = dueDay; day <= until && count < MAX_OCCURRENCES; count++) {
    day = nextMonthlyDay(day, anchorDay);
  }
  return count;
}
