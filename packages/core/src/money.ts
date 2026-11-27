/** Valores sempre em centavos inteiros (RN-051). */
export function assertCents(value: number, name = "valor"): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} deve ser um número inteiro de centavos`);
  }
}

/** Formata como `R$ 1.400,00`, sem depender do ICU do ambiente. */
export function formatBRL(cents: number): string {
  assertCents(cents);
  const abs = Math.abs(cents);
  const reais = String(Math.trunc(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const centavos = String(abs % 100).padStart(2, "0");
  return `${cents < 0 ? "-" : ""}R$ ${reais},${centavos}`;
}
