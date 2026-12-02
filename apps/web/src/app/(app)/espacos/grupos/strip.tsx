/** Os últimos dias em quadradinhos: cheio é feito, vazio não, o último é hoje. */
export function Strip({ days, label }: { days: boolean[]; label: string }) {
  const done = days.filter(Boolean).length;
  return (
    <span role="img" aria-label={`${label}: ${done} dos últimos ${days.length} dias`} className="flex gap-[3px]">
      {days.map((on, index) => (
        <span
          key={index}
          aria-hidden
          className={`bar-y size-3 rounded-[2px] border ${on ? "border-brand bg-brand" : "border-line-strong"} ${index === days.length - 1 ? "ring-1 ring-ink ring-offset-1 ring-offset-surface-200" : ""}`}
          style={{ animationDelay: `${index * 18}ms` }}
        />
      ))}
    </span>
  );
}
