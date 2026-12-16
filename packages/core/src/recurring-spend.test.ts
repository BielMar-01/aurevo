import { describe, expect, it } from "vitest";
import { detectRecurringSpend, type SpendEntry } from "./recurring-spend";

const e = (day: string, amountCents: number, description: string): SpendEntry => ({ day, amountCents, description });
const TODAY = "2026-12-16";

describe("gastos que se repetem", () => {
  it("acha uma assinatura de 3 meses seguidos e diz a próxima data", () => {
    const found = detectRecurringSpend(
      [e("2026-10-12", 3990, "Netflix"), e("2026-11-12", 3990, "NETFLIX.COM 4421"), e("2026-12-12", 3990, "Netflix")],
      TODAY,
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ key: "netflix", amountCents: 3990, dayOfMonth: 12, months: 3, nextDay: "2027-01-12" });
  });

  it("se este mês ainda não saiu e a data não passou, a próxima é neste mês", () => {
    const found = detectRecurringSpend(
      [e("2026-09-20", 10000, "Academia"), e("2026-10-20", 10000, "Academia"), e("2026-11-20", 10000, "Academia")],
      TODAY,
    );
    expect(found[0]).toMatchObject({ months: 3, nextDay: "2026-12-20" });
  });

  it("aceita uma pequena variação de valor, mas não gasto variável como mercado", () => {
    const subscription = [e("2026-10-05", 5000, "Plano de saúde"), e("2026-11-05", 5200, "Plano de saúde"), e("2026-12-05", 5100, "Plano de saúde")];
    expect(detectRecurringSpend(subscription, TODAY)).toHaveLength(1);
    const market = [e("2026-10-05", 15000, "Mercado Extra"), e("2026-11-05", 32000, "Mercado Extra"), e("2026-12-05", 9000, "Mercado Extra")];
    expect(detectRecurringSpend(market, TODAY)).toHaveLength(0);
  });

  it("exige 3 meses seguidos: um buraco quebra a sequência", () => {
    const gap = [e("2026-08-10", 2000, "Spotify"), e("2026-10-10", 2000, "Spotify"), e("2026-12-10", 2000, "Spotify")];
    expect(detectRecurringSpend(gap, TODAY)).toHaveLength(0);
  });

  it("o que parou de se repetir não aparece mais", () => {
    const old = [e("2026-06-10", 2000, "Spotify"), e("2026-07-10", 2000, "Spotify"), e("2026-08-10", 2000, "Spotify")];
    expect(detectRecurringSpend(old, TODAY)).toHaveLength(0);
  });

  it("mais de um lançamento no mesmo mês é compra avulsa, não assinatura", () => {
    const many = [
      e("2026-10-01", 2000, "Padaria Central"), e("2026-10-15", 2000, "Padaria Central"),
      e("2026-11-01", 2000, "Padaria Central"), e("2026-11-15", 2000, "Padaria Central"),
      e("2026-12-01", 2000, "Padaria Central"), e("2026-12-15", 2000, "Padaria Central"),
    ];
    expect(detectRecurringSpend(many, TODAY)).toHaveLength(0);
  });

  it("dia 31 vira o último dia do mês curto e os maiores valores vêm primeiro", () => {
    const found = detectRecurringSpend(
      [
        e("2026-09-30", 100000, "Aluguel Imobiliaria"), e("2026-10-31", 100000, "Aluguel Imobiliaria"), e("2026-11-30", 100000, "Aluguel Imobiliaria"),
        e("2026-10-10", 500, "Icloud"), e("2026-11-10", 500, "Icloud"), e("2026-12-10", 500, "Icloud"),
      ],
      TODAY,
    );
    expect(found.map((f) => f.key)).toEqual(["aluguel imobiliaria", "icloud"]);
    expect(found[0]).toMatchObject({ dayOfMonth: 30, nextDay: "2026-12-30" });
  });
});
