/** Limite aceito pelo banco: R$ 1 bilhão. */
export const MAX_CENTS = 100_000_000_000;

/**
 * Lê um valor digitado em reais (`1.400,00`, `R$ 89,90`, `89.90`) e devolve centavos,
 * sem passar por número de ponto flutuante. Devolve null quando há ambiguidade.
 */
export function parseBRL(input: string): number | null {
  const text = input.replace(/R\$|\s/g, "");
  const match =
    // Vírgula decimal, com ou sem pontos de milhar: 1.400,00 · 1400,5 · 1.400
    /^(-?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(text) ??
    // Ponto decimal só com duas casas: 89.90
    /^(-?)(\d+)\.(\d{2})$/.exec(text);
  if (!match) return null;

  const [, sign, reais = "", cents = ""] = match;
  const total = Number(reais.replace(/\./g, "")) * 100 + Number(cents.padEnd(2, "0"));
  if (total > MAX_CENTS) return null;
  return sign && total !== 0 ? -total : total;
}
