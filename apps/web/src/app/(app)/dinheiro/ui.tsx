/** Peças de tela repetidas nas páginas de Dinheiro. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function Disclosure({
  label,
  open,
  children,
}: {
  label: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className="mt-3 w-full" open={open}>
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
        {label}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

export const amountClass = "shrink-0 font-display text-[17px] font-bold tabular-nums";

export const toOptions = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }));
