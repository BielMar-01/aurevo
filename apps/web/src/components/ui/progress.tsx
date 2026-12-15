export type ProgressTone = "brand" | "positive" | "negative";

const TONE: Record<ProgressTone, string> = { brand: "bg-brand", positive: "bg-positive", negative: "bg-negative" };

/** Barra de progresso. `label` é o que o leitor de tela diz ("Tarefas concluídas"). */
export function Progress({
  value,
  max = 100,
  label,
  tone = "brand",
  className = "",
}: {
  value: number;
  max?: number;
  label: string;
  tone?: ProgressTone;
  className?: string;
}) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(Math.max(value, 0), max)}
      className={`progress${className ? ` ${className}` : ""}`}
    >
      <span className={TONE[tone]} style={{ width: `${percent}%` }} />
    </div>
  );
}
