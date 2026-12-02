import { describe, expect, it } from "vitest";
import {
  decodeStatement,
  detectFormat,
  findHeader,
  guessColumns,
  importOperationId,
  importRequestSchema,
  likelyDuplicates,
  parseCsv,
  parseOfx,
  parseStatementAmount,
  parseStatementDate,
  rowsFromCsv,
  statementKeys,
  suggestInvert,
  toImportRow,
  type StatementRow,
} from "./statement";

describe("datas", () => {
  it("entende os formatos dos bancos e recusa o que não existe", () => {
    for (const text of ["25/12/2026", "25-12-2026", "25.12.2026", "2026-12-25", "20261225", "25/12/26", " 25/12/2026 ", "2026-12-25T10:00:00"]) {
      expect(parseStatementDate(text), text).toBe("2026-12-25");
    }
    for (const text of ["31/02/2026", "2026-13-01", "00/01/2026", "abc", "", "25/12", "01/01/1800"]) {
      expect(parseStatementDate(text), text).toBeNull();
    }
    expect(parseStatementDate("29/02/2028")).toBe("2028-02-29");
    expect(parseStatementDate("29/02/2027")).toBeNull();
  });
});

describe("valores", () => {
  it("lê os jeitos de escrever dinheiro", () => {
    const cases: [string, number][] = [
      ["R$ 1.234,56", 123456], ["-1.234,56", -123456], ["1,234.56", 123456], ["1234.56", 123456],
      ["12,5", 1250], ["12.50", 1250], ["(123,45)", -12345], ["123,45-", -12345], ["+10,00", 1000],
      ["1.234", 123400], ["1,234", 123400], ["0,99", 99], ["1.234.567,89", 123456789], ["-R$ 5,00", -500], ["7", 700],
    ];
    for (const [text, cents] of cases) expect(parseStatementAmount(text), text).toBe(cents);
    for (const text of ["", "abc", "1,2,3x", "12,345,6", "--5"]) expect(parseStatementAmount(text), text).toBeNull();
  });
});

describe("OFX", () => {
  const sgml = `OFXHEADER:100
DATA:OFXSGML
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261203120000[-3:BRT]
<TRNAMT>-45.90
<FITID>20261203001
<MEMO>COMPRA MERCADO &amp; CIA
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261205
<TRNAMT>3500.00
<FITID>20261205002
<NAME>SALARIO
<MEMO>SALARIO EMPRESA X
</STMTTRN>
<STMTTRN>
<DTPOSTED>sem data
<TRNAMT>10.00
<FITID>3
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

  it("lê o formato antigo, sem fechamento das etiquetas, e o XML", () => {
    expect(detectFormat(sgml)).toBe("ofx");
    const { rows, skipped } = parseOfx(sgml);
    expect(skipped).toBe(1);
    expect(rows).toEqual([
      { day: "2026-12-03", description: "COMPRA MERCADO & CIA", amountCents: -4590, bankId: "20261203001" },
      { day: "2026-12-05", description: "SALARIO EMPRESA X", amountCents: 350000, bankId: "20261205002" },
    ]);
    const xml = `<?xml version="1.0"?><OFX><STMTTRN><DTPOSTED>20261210</DTPOSTED><TRNAMT>-12,30</TRNAMT><FITID>a1</FITID><NAME>Padaria</NAME><MEMO>Padaria do Zé</MEMO></STMTTRN></OFX>`;
    // O MEMO que já traz o nome vale sozinho; nomes diferentes se juntam.
    expect(parseOfx(xml.replace("Padaria do Zé", "Pedido 123")).rows[0]!.description).toBe("Padaria - Pedido 123");
    expect(parseOfx(xml).rows).toEqual([{ day: "2026-12-10", description: "Padaria do Zé", amountCents: -1230, bankId: "a1" }]);
  });

  it("um OFX sem lançamentos não dá erro", () => {
    expect(parseOfx("<OFX></OFX>")).toEqual({ rows: [], skipped: 0 });
  });
});

describe("CSV", () => {
  it("acha o separador, as aspas e as quebras de linha", () => {
    expect(parseCsv('Data;Descrição;Valor\n03/12/2026;"Mercado; ""Bom"""; -45,90\n')).toEqual([
      ["Data", "Descrição", "Valor"],
      ["03/12/2026", 'Mercado; "Bom"', "-45,90"],
    ]);
    expect(parseCsv("a,b,c\r\n1,2,3\r\n\r\n4,5,6")).toEqual([["a", "b", "c"], ["1", "2", "3"], ["4", "5", "6"]]);
    expect(parseCsv('x\ty\n"linha\nem duas"\t2')).toEqual([["x", "y"], ["linha\nem duas", "2"]]);
    expect(parseCsv("")).toEqual([]);
  });

  it("reconhece as colunas pelo nome, sem ligar para acento", () => {
    expect(guessColumns(["Data Lançamento", "Histórico", "Valor"])).toEqual({ date: 0, description: 1, amount: 2, debit: -1, credit: -1 });
    expect(guessColumns(["date", "title", "amount"])).toMatchObject({ date: 0, description: 1, amount: 2 });
    expect(guessColumns(["Data", "Descrição", "Débito", "Crédito"])).toEqual({ date: 0, description: 1, amount: -1, debit: 2, credit: 3 });
  });

  it("pula o que o banco escreve antes dos títulos", () => {
    const table = parseCsv("Extrato conta corrente\nAgência 1234;Conta 56789\n\nData;Histórico;Valor\n03/12/2026;PIX Maria;-20,00\n");
    const header = findHeader(table)!;
    expect(header.index).toBe(2);
    expect(rowsFromCsv(table, header.index, header.columns).rows).toEqual([
      { day: "2026-12-03", description: "PIX Maria", amountCents: -2000 },
    ]);
    expect(findHeader([["a", "b"], ["1", "2"]])).toBeNull();
  });

  it("junta débito e crédito num valor com sinal, e conta o que ficou de fora", () => {
    const table = parseCsv("Data;Descrição;Débito;Crédito\n03/12/2026;Mercado;45,90;\n04/12/2026;Salário;;3.500,00\n05/12/2026;Sem valor;;\ndata ruim;X;1,00;\n");
    const { index, columns } = findHeader(table)!;
    const { rows, skipped } = rowsFromCsv(table, index, columns);
    expect(rows.map((r) => r.amountCents)).toEqual([-4590, 350000]);
    expect(skipped).toBe(2);
  });

  it("inverte o sinal, e sugere isso no cartão quando as compras vêm positivas", () => {
    const rows: StatementRow[] = [
      { day: "2026-12-01", description: "A", amountCents: 1000 },
      { day: "2026-12-02", description: "B", amountCents: 2000 },
      { day: "2026-12-03", description: "C", amountCents: -500 },
    ];
    expect(suggestInvert(rows, true)).toBe(true);
    expect(suggestInvert(rows, false)).toBe(false);
    expect(suggestInvert([], true)).toBe(false);
    const table = [["Data", "Valor"], ["01/12/2026", "10,00"]];
    expect(rowsFromCsv(table, 0, guessColumns(table[0]!), true).rows[0]!.amountCents).toBe(-1000);
  });
});

describe("texto do arquivo", () => {
  it("lê UTF-8 e cai no Windows-1252 dos bancos antigos", () => {
    expect(decodeStatement(new TextEncoder().encode("﻿Descrição"))).toBe("Descrição");
    expect(decodeStatement(Uint8Array.from([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0xe7, 0xe3, 0x6f]))).toBe("Descrição");
    expect(detectFormat("Data;Valor")).toBe("csv");
  });
});

describe("identificação e duplicados", () => {
  const row = (day: string, description: string, amountCents: number, bankId?: string): StatementRow => ({ day, description, amountCents, ...(bankId ? { bankId } : {}) });

  it("a chave segue o código do banco; sem ele, conta os repetidos do mesmo dia", () => {
    const keys = statementKeys([
      row("2026-12-01", "Café", -500), row("2026-12-01", "Café", -500), row("2026-12-01", "CAFÉ", -500),
      row("2026-12-01", "Café", -600), row("2026-12-02", "Outro", -1, "abc"),
    ]);
    expect(new Set(keys).size).toBe(5);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[4]).toBe("fitid:abc");
    // Em outra ordem de leitura, o mesmo arquivo gera as mesmas chaves.
    expect(statementKeys([row("2026-12-01", "Café", -500), row("2026-12-01", "Café", -500)])).toEqual(keys.slice(0, 2));
  });

  it("o identificador é um UUID, igual para a mesma conta e linha e diferente nas outras", async () => {
    const a = await importOperationId("00000000-0000-0000-0000-000000000001", "k1");
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(await importOperationId("00000000-0000-0000-0000-000000000001", "k1")).toBe(a);
    expect(await importOperationId("00000000-0000-0000-0000-000000000002", "k1")).not.toBe(a);
    expect(await importOperationId("00000000-0000-0000-0000-000000000001", "k2")).not.toBe(a);
  });

  it("marca o que parece já lançado, uma linha por lançamento existente", () => {
    const rows = [
      row("2026-12-01", "PIX MERCADO BOM PRECO", -4590),
      row("2026-12-01", "PIX MERCADO BOM PRECO", -4590),
      row("2026-12-02", "Uber *trip", -1500),
      row("2026-12-03", "Aluguel", -150000),
      row("2026-12-04", "Salário", 300000),
    ];
    const existing = [
      { day: "2026-12-01", amountCents: -4590, description: "Mercado" },
      { day: "2026-12-02", amountCents: -1500, description: "uber" },
      { day: "2026-12-03", amountCents: -150000, description: "Condomínio" },
      { day: "2026-12-04", amountCents: 300000, description: null },
    ];
    expect(likelyDuplicates(rows, existing)).toEqual([true, false, true, false, true]);
  });

  it("o que vai ao servidor tem sinal, categoria e limites", () => {
    const op = "11111111-1111-4111-8111-111111111111";
    expect(toImportRow(row("2026-12-01", "Café", -500), op, "Alimentação")).toEqual({ op, kind: "expense", amountCents: 500, day: "2026-12-01", category: "Alimentação", description: "Café" });
    expect(toImportRow(row("2026-12-01", "x".repeat(300), 999), op, "Outros")).toMatchObject({ kind: "income", amountCents: 999 });
    const good = { account: op, rows: [toImportRow(row("2026-12-01", "Café", -500), op, "Alimentação")] };
    expect(importRequestSchema.safeParse(good).success).toBe(true);
    expect(importRequestSchema.safeParse({ ...good, rows: [] }).success).toBe(false);
    expect(importRequestSchema.safeParse({ ...good, rows: Array(201).fill(good.rows[0]) }).success).toBe(false);
    expect(importRequestSchema.safeParse({ ...good, rows: [{ ...good.rows[0], amountCents: 0 }] }).success).toBe(false);
    expect(importRequestSchema.safeParse({ ...good, rows: [{ ...good.rows[0], category: " " }] }).success).toBe(false);
  });
});
