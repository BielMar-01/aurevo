import { describe, expect, it } from "vitest";
import { looksLikeTransfer, parseInstallment, rowsFromPdfLines } from "./statement-extras";

describe("parcela de cartão", () => {
  it("lê os jeitos de escrever e tira da descrição", () => {
    expect(parseInstallment("MERCADO LIVRE PARC 03/10")).toEqual({ no: 3, count: 10, clean: "MERCADO LIVRE" });
    expect(parseInstallment("Loja X - Parcela 2 de 6")).toEqual({ no: 2, count: 6, clean: "Loja X" });
    expect(parseInstallment("AMAZON 04/12")).toEqual({ no: 4, count: 12, clean: "AMAZON" });
    expect(parseInstallment("PARC.1/3 FARMACIA")).toEqual({ no: 1, count: 3, clean: "FARMACIA" });
  });
  it("recusa o que não é parcela", () => {
    for (const text of ["PIX 12/12/2026", "Mercado", "LOJA 05/03", "LOJA 1/1", "LOJA 1/60", "PARC 0/5"]) {
      expect(parseInstallment(text), text).toBeNull();
    }
  });
});

describe("transferência e fatura", () => {
  it("reconhece dinheiro que só muda de lugar", () => {
    for (const text of ["TRANSFERÊNCIA ENTRE CONTAS", "Pagamento de Fatura Nubank", "PGTO FATURA CARTAO", "TED mesma titularidade"]) {
      expect(looksLikeTransfer(text), text).toBe(true);
    }
  });
  it("não confunde com gasto de verdade", () => {
    for (const text of ["PIX ENVIADO MARIA", "Mercado Extra", "Transferência para João"]) {
      expect(looksLikeTransfer(text), text).toBe(false);
    }
  });
});

describe("linhas de PDF", () => {
  it("lê data, descrição e valor, com D e C", () => {
    const { rows, skipped } = rowsFromPdfLines(
      [
        "EXTRATO DE CONTA CORRENTE",
        "05/12 MERCADO EXTRA 123,45 D",
        "06/12/2026 SALARIO 3.500,00 C",
        "07/12 PIX RECEBIDO 50,00C",
        "08/12 SALDO DO DIA 1.000,00 C",
        "09/12 CAFE -12,50",
        "10/12 sem valor 12",
      ],
      "2026-12-20",
    );
    expect(rows).toEqual([
      { day: "2026-12-05", description: "MERCADO EXTRA", amountCents: -12345 },
      { day: "2026-12-06", description: "SALARIO", amountCents: 350000 },
      { day: "2026-12-07", description: "PIX RECEBIDO", amountCents: 5000 },
      { day: "2026-12-09", description: "CAFE", amountCents: -1250 },
    ]);
    expect(skipped).toBe(1);
  });
  it("sem ano, uma data que ficaria no futuro é do ano anterior", () => {
    const { rows } = rowsFromPdfLines(["28/12 LOJA 10,00 D", "02/01 CAFE 5,00 D"], "2027-01-10");
    expect(rows.map((r) => r.day)).toEqual(["2026-12-28", "2027-01-02"]);
  });
  it("lê a fatura do cartão, com o mês escrito", () => {
    const { rows } = rowsFromPdfLines(
      ["Total da fatura R$ 900,00", "05 DEZ MERCADO EXTRA R$ 123,45", "06 de dezembro de 2026 UBER *TRIP 18,90", "28 NOV Pagamento recebido -500,00"],
      "2026-12-20",
    );
    expect(rows).toEqual([
      { day: "2026-12-05", description: "MERCADO EXTRA", amountCents: 12345 },
      { day: "2026-12-06", description: "UBER *TRIP", amountCents: 1890 },
      { day: "2026-11-28", description: "Pagamento recebido", amountCents: -50000 },
    ]);
  });
  it("ignora datas que não existem", () => {
    expect(rowsFromPdfLines(["31/02 ALGO 10,00 D"], "2026-12-20").rows).toEqual([]);
  });
});
