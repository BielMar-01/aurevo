function previousDay(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Dias seguidos até hoje (RN-041). Enquanto o dia de hoje não é marcado,
 * a sequência de ontem continua valendo.
 */
export function habitStreak(checkedDays: Iterable<string>, today: string): number {
  const checked = new Set(checkedDays);
  let day = checked.has(today) ? today : previousDay(today);
  let streak = 0;
  while (checked.has(day)) {
    streak += 1;
    day = previousDay(day);
  }
  return streak;
}
