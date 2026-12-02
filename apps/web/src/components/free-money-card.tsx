import { formatBRL, type FreeMoneyResult } from "@aurevo/core";

/** RN-068 e RN-069: mostra as linhas do cálculo; valor negativo não usa vermelho. */
export function FreeMoneyCard({
  result,
  note,
  open,
}: {
  result: FreeMoneyResult;
  /** De onde vem o número. */
  note?: string;
  open?: boolean;
}) {
  const short = result.shortfallCents > 0;

  return (
    <section className="rounded-xl bg-brand-deep p-6 text-on-brand-deep shadow-md">
      <h2 className="text-[0.6875rem] font-semibold tracking-[0.08em] text-on-brand-deep-muted uppercase">
        Dinheiro realmente livre
      </h2>
      <p className="mt-1 font-display text-[44px] leading-[48px] font-semibold tracking-tight tabular-nums">
        {short ? `Faltam ${formatBRL(result.shortfallCents)}` : formatBRL(result.freeCents)}
      </p>
      {note && <p className="mt-1 text-on-brand-deep-muted">{note}</p>}
      <details className="mt-2" open={open}>
        <summary className="flex min-h-11 cursor-pointer items-center text-on-brand-deep-muted">
          Ver o cálculo
        </summary>
        <dl className="mt-2 space-y-2">
          {result.lines.map((line) => (
            <div key={line.key} className="flex justify-between gap-4">
              <dt className="text-on-brand-deep-muted">{line.label}</dt>
              <dd className="font-display font-semibold tabular-nums">
                {formatBRL(line.amountCents)}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
