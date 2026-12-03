"use client";

import {
  dueAtFromDay,
  firstTaskDay,
  MAX_ICS_BYTES,
  MAX_ICS_EVENTS,
  parseIcs,
  plain,
  todayInSaoPaulo,
  type ImportedEvent,
} from "@aurevo/core";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { enqueue } from "@/lib/offline/store";
import { notify } from "@/lib/undo";
import { SyncBanner } from "../../hoje/sync-banner";

const shortDate = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

interface Row {
  event: ImportedEvent;
  /** O dia da primeira vez na Aurevo; para repetidas que já começaram, é a próxima. */
  day: string;
  past: boolean;
  exists: boolean;
}

/** Lê um arquivo .ics, mostra o que vai entrar e cria as tarefas que a pessoa confirmar. */
export function ImportCalendar({ userId }: { userId: string }) {
  const router = useRouter();
  const { view, banner } = useOfflineData(userId);
  const today = todayInSaoPaulo();
  const [parsed, setParsed] = useState<ReturnType<typeof parseIcs> | null>(null);
  const [off, setOff] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const rows: Row[] = useMemo(() => {
    if (!parsed) return [];
    const known = new Set((view?.tasks ?? []).map((task) => `${plain(task.title)}|${task.dueAt ? todayInSaoPaulo(new Date(task.dueAt)) : ""}`));
    return parsed.events.map((event) => {
      const started = event.day < today;
      const day = event.repeat && started ? firstTaskDay(today, event.repeat) : event.repeat ? firstTaskDay(event.day, event.repeat) : event.day;
      return {
        event,
        day,
        past: !event.repeat && started,
        exists: known.has(`${plain(event.title)}|${day}`),
      };
    });
  }, [parsed, view, today]);

  const chosen = rows.filter((row, i) => !off.has(i) && !row.exists);

  async function read(file: File | undefined) {
    setError(undefined);
    setParsed(null);
    if (!file) return;
    if (file.size > MAX_ICS_BYTES) return setError("O arquivo é grande demais. O limite é 1 MB.");
    const result = parseIcs(await file.text());
    if (result.events.length === 0) {
      return setError("Não encontrei compromissos nesse arquivo. Confira se é um calendário .ics.");
    }
    setParsed(result);
    // O que já passou começa desmarcado; o resto, marcado.
    setOff(new Set(result.events.flatMap((event, i) => (!event.repeat && event.day < today ? [i] : []))));
  }

  async function importAll() {
    if (busy || chosen.length === 0) return;
    setBusy(true);
    const now = new Date().toISOString();
    for (const { event, day } of chosen) {
      const rule = event.repeat;
      const until = rule?.until && rule.until >= day ? rule.until : undefined;
      const queued = await enqueue({
        id: crypto.randomUUID(),
        itemId: crypto.randomUUID(),
        type: "create",
        kind: "task",
        title: event.title,
        dueAt: dueAtFromDay(day, event.time ?? null)!,
        createdAt: now,
        ...(event.time ? { time: event.time } : {}),
        ...(rule ? { repeat: rule.repeat } : {}),
        ...(rule?.every ? { every: rule.every } : {}),
        ...(rule?.weekdays?.length ? { weekdays: rule.weekdays } : {}),
        ...(until ? { until } : {}),
      });
      if (!queued) {
        setBusy(false);
        return setError("Não consegui guardar neste aparelho. Libere espaço e tente de novo.");
      }
    }
    notify(`${chosen.length} ${chosen.length === 1 ? "compromisso importado" : "compromissos importados"}.`);
    router.push("/agenda");
  }

  return (
    <section aria-label="Importar calendário" className="mx-auto flex max-w-2xl flex-col gap-3">
      <SyncBanner {...banner} />
      <div className="card flex flex-col gap-3">
        <h2 className="font-display text-2xl font-semibold">Importar de outro calendário</h2>
        <p className="text-ink-muted">
          Exporte o calendário do Google, da Apple ou do Outlook como arquivo <strong>.ics</strong> e escolha-o aqui.
          Cada compromisso vira uma tarefa com data. Nada é enviado a terceiros: o arquivo é lido neste aparelho.
        </p>
        <label className="flex flex-col gap-1 font-semibold">
          Arquivo do calendário
          <input
            type="file"
            accept=".ics,text/calendar"
            className="field font-normal"
            onChange={(event) => void read(event.target.files?.[0])}
          />
        </label>
        {error && (
          <p role="alert" className="font-semibold text-negative">
            {error}
          </p>
        )}
      </div>

      {parsed && (
        <div className="card flex flex-col gap-2">
          <h3 className="font-display text-xl font-semibold">
            {rows.length} {rows.length === 1 ? "compromisso encontrado" : "compromissos encontrados"}
          </h3>
          {(parsed.skipped > 0 || parsed.truncated) && (
            <p className="text-[0.8125rem] text-ink-muted">
              {parsed.skipped > 0 && `${parsed.skipped} sem título ou data foram ignorados. `}
              {parsed.truncated && `Só os primeiros ${MAX_ICS_EVENTS} entram; importe o resto em outro arquivo.`}
            </p>
          )}
          <ul className="ruled">
            {rows.map((row, i) => (
              <li key={i}>
                <label className="flex min-h-12 items-start gap-3 py-2">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 accent-brand"
                    checked={!off.has(i) && !row.exists}
                    disabled={row.exists}
                    onChange={(event) =>
                      setOff((current) => {
                        const next = new Set(current);
                        if (event.target.checked) next.delete(i);
                        else next.add(i);
                        return next;
                      })
                    }
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold break-words">{row.event.title}</span>
                    <span className="block text-[0.8125rem] text-ink-muted">
                      {shortDate(row.day)}
                      {row.event.time ? ` às ${row.event.time}` : ""}
                      {row.event.repeat ? " · repete" : ""}
                      {row.event.simplified ? " · repete de um jeito que a Aurevo não reproduz: entra só uma vez" : ""}
                      {row.past ? " · já passou" : ""}
                      {row.exists ? " · já existe nas suas tarefas" : ""}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" className="button-primary" disabled={busy || chosen.length === 0} onClick={() => void importAll()}>
            {busy ? "Importando…" : `Importar ${chosen.length} ${chosen.length === 1 ? "compromisso" : "compromissos"}`}
          </button>
        </div>
      )}
    </section>
  );
}
