/**
 * Importar extrato (D2): o que o CSV e o OFX não dizem sozinhos. Reconhece parcela de cartão,
 * transferência entre contas e pagamento de fatura (que não são gasto nem receita de verdade) e lê
 * as linhas de um PDF a partir do texto já extraído.
 */
import { plain } from "./discover";
import { parseStatementAmount, parseStatementDate, type StatementRow } from "./statement";

export interface Installment {
  no: number;
  count: number;
  /** A descrição sem o "PARC 03/10". */
  clean: string;
}

const PATTERNS = [
  /\bparc(?:ela|\.)?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/i,
  /\b(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\s*parc(?:elas?|\.)?\b/i,
  /\s(\d{1,2})\/(\d{1,2})$/,
];

/** "MERCADO LIVRE PARC 03/10" → parcela 3 de 10. Só vale de 2 a 48 parcelas, como no banco. */
export function parseInstallment(description: string): Installment | null {
  for (const pattern of PATTERNS) {
    const match = pattern.exec(description);
    if (!match) continue;
    const no = Number(match[1]);
    const count = Number(match[2]);
    if (count < 2 || count > 48 || no < 1 || no > count) continue;
    const clean = description.replace(pattern, " ").replace(/[\s\-–]+$/, "").replace(/\s+/g, " ").trim();
    return { no, count, clean: clean || description.trim() };
  }
  return null;
}

const TRANSFER_WORDS = [
  "transferencia entre contas",
  "transf entre contas",
  "transferencia propria",
  "mesma titularidade",
  "entre contas",
  "pagamento de fatura",
  "pagamento fatura",
  "pgto fatura",
  "pagto fatura",
  "pag fatura",
  "fatura paga",
  "pagamento recebido",
  "pagamento efetuado",
  "aplicacao automatica",
  "resgate automatico",
];

/**
 * Linhas que costumam ser dinheiro mudando de lugar, não gasto nem receita: transferência entre
 * contas próprias e pagamento de fatura. Importar os dois lados contaria o mesmo dinheiro duas vezes.
 */
export function looksLikeTransfer(description: string): boolean {
  const text = plain(description);
  return TRANSFER_WORDS.some((word) => text.includes(word));
}

// ---------- PDF ----------

const AMOUNT_AT_END = /(-?\s?(?:R\$\s?)?\d{1,3}(?:\.\d{3})*,\d{2}|-?\s?(?:R\$\s?)?\d+,\d{2})\s*(-|[CD])?\s*$/i;
const DATE_AT_START = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?\s+/;

export interface PdfResult {
  rows: StatementRow[];
  /** Linhas com data que não tiveram valor legível. */
  skipped: number;
}

/** Fatura de cartão: "05 DEZ" ou "05 de dezembro de 2026". */
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const NAMED_DATE = /^(\d{1,2})\s+(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?(?:\s+(?:de\s+)?(\d{4}))?\s+/i;

function startDate(line: string): { dayOfMonth: number; month: number; year?: number; length: number } | null {
  const numeric = DATE_AT_START.exec(line);
  if (numeric) {
    const year = numeric[3] ? (numeric[3].length === 2 ? 2000 + Number(numeric[3]) : Number(numeric[3])) : undefined;
    return { dayOfMonth: Number(numeric[1]), month: Number(numeric[2]), year, length: numeric[0].length };
  }
  const named = NAMED_DATE.exec(line);
  if (!named) return null;
  return {
    dayOfMonth: Number(named[1]),
    month: MONTHS.indexOf(named[2]!.toLowerCase()) + 1,
    year: named[3] ? Number(named[3]) : undefined,
    length: named[0].length,
  };
}

/**
 * Lê as linhas de texto de um extrato ou fatura em PDF: "DD/MM[/AAAA] descrição valor" ou
 * "05 DEZ descrição R$ 123,45". "D" e "-" no fim são
 * saída, "C" é entrada. Sem o ano na linha, vale o de `today` (AAAA-MM-DD); se assim a data ficar
 * no futuro, é do ano anterior (extrato de janeiro com lançamentos de dezembro). Linhas sem data
 * (saldo, títulos) são ignoradas sem contar como falha.
 */
export function rowsFromPdfLines(lines: readonly string[], today: string): PdfResult {
  const fallbackYear = Number(today.slice(0, 4));
  const rows: StatementRow[] = [];
  let skipped = 0;
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    const date = startDate(line);
    if (!date) continue;
    const year = date.year ?? fallbackYear;
    let day = parseStatementDate(`${date.dayOfMonth}/${date.month}/${year}`);
    if (day && !date.year && day > today) day = parseStatementDate(`${date.dayOfMonth}/${date.month}/${year - 1}`);
    const rest = line.slice(date.length);
    const amount = AMOUNT_AT_END.exec(rest);
    if (!day || !amount) {
      if (day && /\d/.test(rest)) skipped += 1;
      continue;
    }
    let cents = parseStatementAmount(amount[1]!);
    if (cents === null || cents === 0) {
      skipped += 1;
      continue;
    }
    const mark = amount[2]?.toUpperCase();
    if (mark === "D" || mark === "-") cents = -Math.abs(cents);
    else if (mark === "C") cents = Math.abs(cents);
    const description = rest.slice(0, amount.index).replace(/\s+/g, " ").trim();
    if (/^saldo\b/i.test(plain(description))) continue;
    rows.push({ day, description, amountCents: cents });
  }
  return { rows, skipped };
}
