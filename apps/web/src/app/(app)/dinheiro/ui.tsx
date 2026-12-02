/** Peças de tela repetidas nas páginas de Dinheiro. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export { ModalButton } from "@/components/modal";
export { Disclosure } from "./disclosure";

export const amountClass = "shrink-0 font-display text-[1.0625rem] font-bold tabular-nums";

export const toOptions = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }));
