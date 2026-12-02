"use client";

import {
  decodeStatement,
  detectFormat,
  findHeader,
  formatBRL,
  guessColumns,
  importOperationId,
  likelyDuplicates,
  parseCsv,
  parseOfx,
  rowsFromCsv,
  statementKeys,
  STATEMENT_LIMITS,
  suggestCategory,
  suggestInvert,
  toImportRow,
  type CategoryHint,
  type Columns,
  type ExistingEntry,
  type ImportRow,
  type StatementRow,
} from "@aurevo/core";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SelectField } from "@/components/fields";
import { importStatement, type ImportResult } from "./actions";

interface Account {
  id: string;
  name: string;
  card: boolean;
}

interface Props {
  accounts: Account[];
  categories: { expense: string[]; income: string[] };
  hints: CategoryHint[];
  today: string;
}

type Parsed =
  | { format: "ofx"; rows: StatementRow[]; skipped: number }
  | { format: "csv"; table: string[][]; header: number; columns: Columns };

interface Line {
  row: StatementRow;
  op: string;
  /** Por que não vem marcada, ou não dá para marcar. */
  note?: string;
  locked: boolean;
}

const COLUMN_LABELS = [
  ["date", "Data"],
  ["description", "Descrição"],
  ["amount", "Valor"],
  ["debit", "Saída (opcional)"],
  ["credit", "Entrada (opcional)"],
] as const;

const dayText = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

function Mapping({ table, header, columns, onChange }: {
  table: string[][];
  header: number;
  columns: Columns;
  onChange: (columns: Columns) => void;
}) {
  const names = table[header] ?? [];
  return (
    <section aria-label="Colunas do arquivo" className="card">
      <h3 className="font-display text-xl font-semibold">Colunas do arquivo</h3>
      <p className="text-[0.8125rem] text-ink-muted">Confira o que é cada coluna. Mudou? A lista abaixo se refaz.</p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {COLUMN_LABELS.map(([key, label]) => (
          <SelectField
            key={key}
            label={label}
            value={String(columns[key])}
            onChange={(event) => onChange({ ...columns, [key]: Number(event.target.value) })}
            options={[
              { value: "-1", label: "Nenhuma" },
              ...names.map((name, index) => ({ value: String(index), label: name || `Coluna ${index + 1}` })),
            ]}
          />
        ))}
      </div>
    </section>
  );
}

/** Lê o arquivo, mostra o que vai ser importado e importa o que a pessoa confirmar. */
export function ImportScreen({ accounts, categories, hints, today }: Props) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const account = accounts.find((a) => a.id === accountId);
  const [fileName, setFileName] = useState<string>();
  const [parsed, setParsed] = useState<Parsed>();
  const [invert, setInvert] = useState(false);
  const [error, setError] = useState<string>();
  // O que a conferência com o servidor devolveu, e para quais linhas e conta.
  const [checked, setChecked] = useState<{ source: StatementRow[]; account: string; lines: Line[]; failed?: boolean }>();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [chosen, setChosen] = useState<Record<number, string>>({});
  const [progress, setProgress] = useState<string>();
  const [summary, setSummary] = useState<{ result: ImportResult; failedNotes: string[]; month: string }>();

  // As linhas do arquivo, na leitura atual.
  const rows = useMemo<StatementRow[]>(() => {
    if (!parsed) return [];
    return parsed.format === "ofx"
      ? parsed.rows
      : rowsFromCsv(parsed.table, parsed.header, parsed.columns, invert).rows;
  }, [parsed, invert]);
  const skipped =
    parsed?.format === "ofx"
      ? parsed.skipped
      : parsed
        ? rowsFromCsv(parsed.table, parsed.header, parsed.columns, invert).skipped
        : 0;

  const tooMany = rows.length > STATEMENT_LIMITS.rows;
  const current = checked && checked.source === rows && checked.account === accountId ? checked : undefined;
  const lines = current?.lines ?? [];
  const checking = Boolean(account) && rows.length > 0 && !tooMany && !current;
  const shownError =
    error ??
    (tooMany ? `O arquivo tem ${rows.length} lançamentos e o limite é ${STATEMENT_LIMITS.rows}. Exporte um período menor.` : undefined) ??
    (current?.failed ? "Não consegui conferir o que já está lançado. Sem internet, não dá para importar." : undefined);

  const suggest = (row: StatementRow) => {
    const kind = row.amountCents < 0 ? "expense" : "income";
    return suggestCategory(hints, kind, row.description, categories[kind]) ?? "Outros";
  };

  async function load(file: File) {
    setError(undefined);
    setSummary(undefined);
    setParsed(undefined);
    setChecked(undefined);
    setFileName(file.name);
    if (file.size > STATEMENT_LIMITS.bytes) return setError("O arquivo passa de 2 MB. Exporte um período menor.");
    const text = decodeStatement(new Uint8Array(await file.arrayBuffer()));
    if (detectFormat(text) === "ofx") {
      const ofx = parseOfx(text);
      setInvert(false);
      return setParsed({ format: "ofx", ...ofx });
    }
    const table = parseCsv(text);
    const found = findHeader(table);
    const header = found?.index ?? 0;
    const columns = found?.columns ?? guessColumns(table[0] ?? []);
    const first = rowsFromCsv(table, header, columns, false).rows;
    setInvert(suggestInvert(first, Boolean(account?.card)));
    setParsed({ format: "csv", table, header, columns });
  }

  // Quando a leitura muda, confere o que já existe e monta a lista.
  useEffect(() => {
    if (!account || rows.length === 0 || rows.length > STATEMENT_LIMITS.rows) return;
    let live = true;
    void (async () => {
      const keys = statementKeys(rows);
      const ops = await Promise.all(keys.map((key) => importOperationId(account.id, key)));
      const days = rows.map((row) => row.day).sort();
      let existing: ExistingEntry[] = [];
      let imported = new Set<string>();
      try {
        const response = await fetch("/api/money/statement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account: account.id, from: days[0], to: days.at(-1), ops }),
        });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as { existing: ExistingEntry[]; imported: string[] };
        existing = body.existing;
        imported = new Set(body.imported);
      } catch {
        if (live) setChecked({ source: rows, account: account.id, lines: [], failed: true });
        return;
      }
      if (!live) return;
      const likely = likelyDuplicates(rows, existing);
      const next = rows.map((row, i): Line => {
        const op = ops[i]!;
        if (imported.has(op)) return { row, op, note: "já importado antes", locked: true };
        if (row.day > today) return { row, op, note: "data no futuro", locked: true };
        if (likely[i]) return { row, op, note: "parece já lançado", locked: false };
        if (account.card && row.amountCents > 0) return { row, op, note: "pagamento ou estorno: confira", locked: false };
        return { row, op, locked: false };
      });
      setSelected(new Set(next.flatMap((line, i) => (line.locked || line.note ? [] : [i]))));
      setChosen({});
      setChecked({ source: rows, account: account.id, lines: next });
    })();
    return () => {
      live = false;
    };
  }, [rows, account, today]);

  const categoryOf = (i: number) => chosen[i] ?? suggest(lines[i]!.row);
  // A seleção pode sobrar de uma leitura anterior: só vale o que ainda existe na lista.
  const picked = [...selected].flatMap((i) => (lines[i] ? [lines[i]] : []));
  const outCents = picked.filter((l) => l.row.amountCents < 0).reduce((sum, l) => sum - l.row.amountCents, 0);
  const inCents = picked.filter((l) => l.row.amountCents > 0).reduce((sum, l) => sum + l.row.amountCents, 0);

  async function confirm() {
    if (!account || picked.length === 0) return;
    setError(undefined);
    const batch: ImportRow[] = [...selected]
      .filter((i) => lines[i])
      .sort((a, b) => a - b)
      .map((i) => toImportRow(lines[i]!.row, lines[i]!.op, categoryOf(i)));
    const total: ImportResult = { imported: 0, existing: 0, failed: [] };
    for (let from = 0; from < batch.length; from += STATEMENT_LIMITS.batch) {
      setProgress(`Importando ${Math.min(from + STATEMENT_LIMITS.batch, batch.length)} de ${batch.length}…`);
      try {
        const result = await importStatement(account.id, batch.slice(from, from + STATEMENT_LIMITS.batch));
        if (result.error) {
          setError(`${result.error} ${total.imported} já foram importados; confira antes de tentar de novo.`);
          setProgress(undefined);
          return;
        }
        total.imported += result.imported;
        total.existing += result.existing;
        total.failed.push(...result.failed);
      } catch {
        setError(`Sem conexão. ${total.imported} já foram importados; importe de novo para terminar: o que já entrou não repete.`);
        setProgress(undefined);
        return;
      }
    }
    setProgress(undefined);
    const latest = batch.map((r) => r.day).sort().at(-1)!;
    const byOp = new Map(batch.map((r) => [r.op, r]));
    setSummary({
      result: total,
      failedNotes: total.failed.slice(0, 5).map((f) => `${dayText(byOp.get(f.op)?.day ?? latest)}, ${byOp.get(f.op)?.description || "sem descrição"}`),
      month: latest.slice(0, 7),
    });
    setParsed(undefined);
    setChecked(undefined);
    setSelected(new Set());
    setChosen({});
  }

  if (accounts.length === 0) {
    return (
      <p className="card mt-3 text-ink-muted">
        Cadastre uma conta em “Contas e cartões” antes de importar um extrato.
      </p>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-4 pb-28">
      <section className="card flex flex-col gap-3">
        <p className="text-ink-muted">
          Escolha o extrato do banco em CSV ou OFX. O arquivo é lido no seu aparelho; só os lançamentos
          que você confirmar são enviados.
        </p>
        <SelectField
          label="Importar para a conta"
          value={accountId}
          onChange={(event) => {
            setAccountId(event.target.value);
            setSummary(undefined);
          }}
          options={accounts.map((a) => ({ value: a.id, label: a.card ? `${a.name} (cartão)` : a.name }))}
        />
        <label className="flex flex-col gap-1 font-semibold">
          Arquivo do extrato
          <input
            type="file"
            accept=".csv,.ofx,.txt,text/csv,application/x-ofx"
            className="field font-normal"
            onChange={(event) => {
              const input = event.target;
              const file = input.files?.[0];
              if (file) void load(file);
              // Limpa o campo: escolher o mesmo arquivo de novo precisa funcionar.
              input.value = "";
            }}
          />
        </label>
        {fileName && <p className="text-[0.8125rem] text-ink-muted">Arquivo: {fileName}</p>}
      </section>

      {shownError && (
        <p role="alert" className="card text-negative">
          {shownError}
        </p>
      )}

      {summary && (
        <section role="status" className="sticky-note">
          <h3 className="font-display text-2xl font-semibold">Importação concluída</h3>
          <p className="font-display text-lg">
            {summary.result.imported} {summary.result.imported === 1 ? "lançamento importado" : "lançamentos importados"}
            {summary.result.existing > 0 && `, ${summary.result.existing} já existiam`}
            {summary.result.failed.length > 0 && `, ${summary.result.failed.length} com problema`}.
          </p>
          {summary.failedNotes.length > 0 && (
            <ul className="mt-1 text-[0.8125rem]">
              {summary.failedNotes.map((note) => (
                <li key={note}>Não entrou: {note}</li>
              ))}
            </ul>
          )}
          <Link href={`/dinheiro/lancamentos?mes=${summary.month}`} className="mt-2 inline-flex min-h-11 items-center font-semibold underline">
            Ver os lançamentos
          </Link>
        </section>
      )}

      {parsed?.format === "csv" && (
        <>
          <Mapping
            table={parsed.table}
            header={parsed.header}
            columns={parsed.columns}
            onChange={(columns) => setParsed({ ...parsed, columns })}
          />
          <label className="flex min-h-11 items-center gap-3 font-semibold">
            <input type="checkbox" className="size-5 accent-brand" checked={invert} onChange={(e) => setInvert(e.target.checked)} />
            Inverter os sinais (as compras vêm como valor positivo)
          </label>
        </>
      )}

      {parsed && !checking && rows.length === 0 && !shownError && (
        <p className="card text-ink-muted">
          Não achei lançamentos neste arquivo.
          {parsed.format === "csv" && " Confira as colunas acima."}
        </p>
      )}
      {skipped > 0 && lines.length > 0 && (
        <p className="text-[0.8125rem] text-ink-muted">
          {skipped} {skipped === 1 ? "linha foi ignorada" : "linhas foram ignoradas"} por não ter dia ou valor.
        </p>
      )}
      {checking && <p role="status" className="text-ink-muted">Conferindo o que já está lançado…</p>}

      {lines.length > 0 && (
        <section aria-label="Lançamentos do arquivo" className="card py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xl font-semibold">{lines.length} no arquivo</h3>
            <div className="flex gap-3">
              <button type="button" className="min-h-11 font-semibold text-brand" onClick={() => setSelected(new Set(lines.flatMap((l, i) => (l.locked ? [] : [i]))))}>
                Marcar todos
              </button>
              <button type="button" className="min-h-11 font-semibold text-brand" onClick={() => setSelected(new Set())}>
                Desmarcar
              </button>
            </div>
          </div>
          <ul className="ruled">
            {lines.map((line, i) => {
              const kind = line.row.amountCents < 0 ? "expense" : "income";
              return (
                <li key={line.op} className="py-2">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 size-5 shrink-0 accent-brand"
                      disabled={line.locked}
                      checked={selected.has(i)}
                      aria-label={`Importar: ${line.row.description || "sem descrição"}, ${dayText(line.row.day)}, ${formatBRL(line.row.amountCents)}`}
                      onChange={(event) =>
                        setSelected((current) => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(i);
                          else next.delete(i);
                          return next;
                        })
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 font-semibold break-words">{line.row.description || "Sem descrição"}</span>
                        <span className={`shrink-0 font-display font-semibold tabular-nums ${line.row.amountCents > 0 ? "text-positive" : ""}`}>
                          {formatBRL(line.row.amountCents)}
                        </span>
                      </span>
                      <span className="block text-[0.8125rem] text-ink-muted">
                        {dayText(line.row.day)}
                        {line.note && <strong className="text-warning"> · {line.note}</strong>}
                      </span>
                    </span>
                  </label>
                  {!line.locked && selected.has(i) && (
                    <div className="mt-1 pl-8">
                      <select
                        aria-label={`Categoria: ${line.row.description || dayText(line.row.day)}`}
                        className="field min-h-11 w-full"
                        value={categoryOf(i)}
                        onChange={(event) => setChosen((current) => ({ ...current, [i]: event.target.value }))}
                      >
                        {(categories[kind].includes(categoryOf(i)) ? categories[kind] : [categoryOf(i), ...categories[kind]]).map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {lines.length > 0 && (
        // Fica à vista, acima da barra do app, enquanto a pessoa percorre a lista.
        <div className="fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[9] mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 border-t-2 border-brand bg-surface-200 px-4 py-2 shadow-md sm:bottom-0 sm:left-[calc(var(--menu-width))]">
          <p role="status" className="text-[0.8125rem]">
            <strong>{picked.length} selecionados</strong>
            <br />
            {outCents > 0 && `Saídas ${formatBRL(outCents)}`}
            {outCents > 0 && inCents > 0 && " · "}
            {inCents > 0 && `Entradas ${formatBRL(inCents)}`}
          </p>
          <button type="button" className="button-primary" disabled={picked.length === 0 || Boolean(progress)} onClick={() => void confirm()}>
            {progress ?? `Importar ${picked.length}`}
          </button>
        </div>
      )}
    </div>
  );
}
