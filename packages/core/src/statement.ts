/**
 * Importar um extrato bancário (CSV ou OFX). Tudo roda no aparelho: o arquivo não é enviado, só
 * os lançamentos que a pessoa confirmar.
 */
import { z } from "zod";
import { MAX_CENTS } from "./money-input";
import { plain } from "./discover";

/** Tamanho e quantidade que o app aceita de uma vez. */
export const STATEMENT_LIMITS = { bytes: 2_000_000, rows: 2000, batch: 200 } as const;

// ---------- Texto ----------

/** UTF-8; se não for, o Windows-1252 dos bancos brasileiros mais antigos. */
export function decodeStatement(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export type StatementFormat = "ofx" | "csv";

export const detectFormat = (text: string): StatementFormat =>
  /<OFX[\s>]|OFXHEADER:/i.test(text.slice(0, 4000)) ? "ofx" : "csv";

// ---------- Data e valor ----------

const pad = (n: number) => String(n).padStart(2, "0");

/** Uma data de verdade, em AAAA-MM-DD, ou null. */
function realDay(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= last ? `${year}-${pad(month)}-${pad(day)}` : null;
}

/** 25/12/2026, 25/12/26, 2026-12-25, 25-12-2026, 25.12.2026 e 20261225. */
export function parseStatementDate(text: string): string | null {
  const value = text.trim().replace(/[T\s].*$/, "");
  let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
  if (match) return realDay(Number(match[1]), Number(match[2]), Number(match[3]));
  match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(value);
  if (match) {
    const year = match[3]!.length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
    return realDay(year, Number(match[2]), Number(match[1]));
  }
  match = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  return match ? realDay(Number(match[1]), Number(match[2]), Number(match[3])) : null;
}

/**
 * Valor em centavos, com sinal. Entende "R$ 1.234,56", "-1.234,56", "1,234.56", "1234.56",
 * "(123,45)" e "123,45-". O último separador é o dos centavos.
 */
export function parseStatementAmount(text: string): number | null {
  let value = text.trim().replace(/R\$|\s/g, "");
  if (!value) return null;
  let negative = false;
  if (/^\(.*\)$/.test(value)) {
    negative = true;
    value = value.slice(1, -1);
  }
  if (value.endsWith("-")) {
    negative = !negative;
    value = value.slice(0, -1);
  }
  if (value.startsWith("-")) {
    negative = !negative;
    value = value.slice(1);
  } else if (value.startsWith("+")) {
    value = value.slice(1);
  }
  if (!/^[\d.,]+$/.test(value)) return null;
  const comma = value.lastIndexOf(",");
  const dot = value.lastIndexOf(".");
  let normal: string;
  if (comma >= 0 && dot >= 0) {
    // O que vem por último separa os centavos.
    const decimal = comma > dot ? "," : ".";
    const thousands = decimal === "," ? "." : ",";
    normal = value.split(thousands).join("").replace(decimal, ".");
  } else if (comma >= 0 || dot >= 0) {
    const sep = comma >= 0 ? "," : ".";
    const parts = value.split(sep);
    // 1.234 e 1,234 são milhares (três dígitos depois não são centavos); 12,5 e 12.50 são centavos.
    const grouped = parts.slice(1).every((part) => part.length === 3) && parts[0]!.length >= 1 && parts[0]!.length <= 3;
    if (grouped) normal = parts.join("");
    else if (parts.length === 2 && parts[1]!.length <= 2) normal = `${parts[0]}.${parts[1]}`;
    else return null;
  } else {
    normal = value;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  const cents = Math.round(Number(normal) * 100);
  return negative ? -cents : cents;
}

// ---------- OFX ----------

export interface StatementRow {
  /** AAAA-MM-DD. */
  day: string;
  description: string;
  /** Negativo é saída. */
  amountCents: number;
  /** O código do banco, quando há (FITID do OFX): identifica o lançamento para sempre. */
  bankId?: string;
}

const decodeEntities = (text: string) =>
  text
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&amp;/gi, "&");

/** O valor de uma etiqueta, no OFX com ou sem fechamento. */
function tag(block: string, name: string): string | undefined {
  const match = new RegExp(`<${name}>([^<\\r\\n]*)`, "i").exec(block);
  const value = match?.[1]?.trim();
  return value ? decodeEntities(value) : undefined;
}

export interface ParsedOfx {
  rows: StatementRow[];
  /** Linhas que não deu para ler (sem data ou sem valor). */
  skipped: number;
}

export function parseOfx(text: string): ParsedOfx {
  const rows: StatementRow[] = [];
  let skipped = 0;
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  for (const raw of blocks) {
    const block = raw.split(/<\/STMTTRN>/i)[0]!;
    const day = parseStatementDate((tag(block, "DTPOSTED") ?? "").slice(0, 8));
    const amount = parseStatementAmount(tag(block, "TRNAMT") ?? "");
    if (!day || amount === null || amount === 0) {
      skipped += 1;
      continue;
    }
    const memo = tag(block, "MEMO");
    const name = tag(block, "NAME");
    const description = memo && name && plain(memo) !== plain(name) && !plain(memo).includes(plain(name)) ? `${name} - ${memo}` : (memo ?? name ?? "");
    rows.push({ day, description: description.replace(/\s+/g, " ").trim(), amountCents: amount, bankId: tag(block, "FITID") });
  }
  return { rows, skipped };
}

// ---------- CSV ----------

/** Separa por ; , ou tab, com aspas. Devolve só linhas com algo escrito. */
export function parseCsv(text: string): string[][] {
  const lines = text.split(/\r\n|\n|\r/).filter((line) => line.trim() !== "");
  const sample = lines.slice(0, 10).join("\n").replace(/"[^"]*"/g, "");
  const count = (sep: string) => sample.split(sep).length - 1;
  const delimiter = [";", "\t", ","].sort((a, b) => count(b) - count(a))[0]!;

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/\r\n|\r/g, "\n");
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n") {
      row.push(cell.trim());
      cell = "";
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

/** Em que coluna está cada coisa. -1: não achou. */
export interface Columns {
  date: number;
  description: number;
  /** Um valor com sinal. */
  amount: number;
  /** Ou duas colunas, de saída e de entrada. */
  debit: number;
  credit: number;
}

const NAMES = {
  date: ["data", "date", "dt", "data lancamento", "data da compra", "data transacao", "data mov", "data movimento", "data do lancamento"],
  description: ["descricao", "historico", "lancamento", "estabelecimento", "memo", "nome", "detalhes", "titulo", "title", "description"],
  amount: ["valor", "amount", "quantia", "valor r$", "valor (r$)"],
  debit: ["debito", "saida", "saidas", "debit", "valor debito"],
  credit: ["credito", "entrada", "entradas", "credit", "valor credito"],
} as const;

const find = (header: string[], names: readonly string[]) => {
  const plains = header.map(plain);
  const exact = plains.findIndex((h) => names.includes(h));
  return exact >= 0 ? exact : plains.findIndex((h) => names.some((n) => n.length > 3 && h.includes(n)));
};

export function guessColumns(header: string[]): Columns {
  return {
    date: find(header, NAMES.date),
    description: find(header, NAMES.description),
    amount: find(header, NAMES.amount),
    debit: find(header, NAMES.debit),
    credit: find(header, NAMES.credit),
  };
}

const usable = (c: Columns) => c.date >= 0 && (c.amount >= 0 || c.debit >= 0 || c.credit >= 0);

/** Procura a linha de títulos nas primeiras, pulando o que o banco põe antes. */
export function findHeader(rows: string[][]): { index: number; columns: Columns } | null {
  for (let index = 0; index < Math.min(rows.length, 20); index++) {
    const columns = guessColumns(rows[index]!);
    if (usable(columns)) return { index, columns };
  }
  return null;
}

export interface CsvResult {
  rows: StatementRow[];
  skipped: number;
}

/** Lê as linhas depois dos títulos. `invert` troca o sinal de todos os valores. */
export function rowsFromCsv(
  table: string[][],
  headerIndex: number,
  columns: Columns,
  invert = false,
): CsvResult {
  const rows: StatementRow[] = [];
  let skipped = 0;
  const at = (row: string[], index: number) => (index >= 0 ? (row[index] ?? "") : "");
  for (const row of table.slice(headerIndex + 1)) {
    const day = parseStatementDate(at(row, columns.date));
    let cents: number | null = null;
    if (columns.amount >= 0) cents = parseStatementAmount(at(row, columns.amount));
    if (cents === null && (columns.debit >= 0 || columns.credit >= 0)) {
      const out = parseStatementAmount(at(row, columns.debit));
      const into = parseStatementAmount(at(row, columns.credit));
      if (out !== null || into !== null) cents = Math.abs(into ?? 0) - Math.abs(out ?? 0);
    }
    if (!day || cents === null || cents === 0) {
      skipped += 1;
      continue;
    }
    rows.push({
      day,
      description: at(row, columns.description).replace(/\s+/g, " ").trim(),
      amountCents: invert ? -cents : cents,
    });
  }
  return { rows, skipped };
}

/**
 * Cartão costuma trazer as compras como valor positivo. Se a conta é cartão e a maioria dos
 * valores é positiva, sugere inverter. Nas outras contas, não.
 */
export function suggestInvert(rows: readonly StatementRow[], card: boolean): boolean {
  if (!card || rows.length === 0) return false;
  return rows.filter((row) => row.amountCents > 0).length > rows.length / 2;
}

// ---------- Duplicados e identificação ----------

/**
 * A chave de um lançamento do arquivo. Com o código do banco, ele basta; sem, vale dia, valor e
 * descrição, e a ordem entre os repetidos (dois cafés iguais no mesmo dia continuam sendo dois).
 */
export function statementKeys(rows: readonly StatementRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    if (row.bankId) return `fitid:${row.bankId}`;
    const base = `${row.day}|${row.amountCents}|${plain(row.description)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return `${base}|${n}`;
  });
}

/** O identificador da operação, o mesmo para a mesma conta e a mesma linha: reimportar não duplica. */
export async function importOperationId(account: string, key: string): Promise<string> {
  const bytes = new TextEncoder().encode(`aurevo-import|${account}|${key}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 16);
  // Versão 4 e variante, para ser um UUID válido.
  hash[6] = (hash[6]! & 0x0f) | 0x40;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export interface ExistingEntry {
  day: string;
  /** Com sinal, como no banco. */
  amountCents: number;
  description: string | null;
}

/** Descrições parecidas: uma contém a outra ou começam pela mesma palavra, ou a existente é vazia. */
function similar(a: string, b: string | null): boolean {
  const x = plain(a);
  const y = plain(b ?? "");
  if (!x || !y) return true;
  return x.includes(y) || y.includes(x) || x.split(" ")[0] === y.split(" ")[0];
}

/**
 * Quais linhas parecem já lançadas à mão: mesmo dia, mesmo valor e descrição parecida. Cada
 * lançamento existente cobre uma linha só.
 */
export function likelyDuplicates(rows: readonly StatementRow[], existing: readonly ExistingEntry[]): boolean[] {
  const used = new Set<number>();
  return rows.map((row) => {
    const at = existing.findIndex(
      (entry, i) =>
        !used.has(i) &&
        entry.day === row.day &&
        entry.amountCents === row.amountCents &&
        similar(row.description, entry.description),
    );
    if (at < 0) return false;
    used.add(at);
    return true;
  });
}

// ---------- O que vai ao servidor ----------

/** As mesmas regras estão no banco (import_entries). */
export const importRowSchema = z.strictObject({
  op: z.guid(),
  kind: z.enum(["income", "expense"]),
  amountCents: z.number().int().min(1).max(MAX_CENTS),
  day: z.iso.date(),
  category: z.string().trim().min(1).max(40),
  description: z.string().trim().max(200),
});
export type ImportRow = z.infer<typeof importRowSchema>;

export const importRequestSchema = z.strictObject({
  account: z.guid(),
  rows: z.array(importRowSchema).min(1).max(STATEMENT_LIMITS.batch),
});

/** O que a tela pergunta ao servidor antes de importar: o que já existe no período. */
export const statementLookupSchema = z.strictObject({
  account: z.guid(),
  from: z.iso.date(),
  to: z.iso.date(),
  ops: z.array(z.guid()).max(STATEMENT_LIMITS.rows),
});

/** Uma linha do extrato pronta para importar, com a categoria escolhida. */
export function toImportRow(row: StatementRow, op: string, category: string): ImportRow {
  return {
    op,
    kind: row.amountCents < 0 ? "expense" : "income",
    amountCents: Math.abs(row.amountCents),
    day: row.day,
    category,
    description: row.description.slice(0, 200),
  };
}
