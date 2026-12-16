"use client";

import { cleanJournal, journalKey, type JournalKind } from "@aurevo/core";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { enqueue } from "@/lib/offline/store";
import { RuledTextarea } from "./ui";

interface Draft {
  body: string;
  at: string;
}

/** O rascunho do aparelho vale mais que o do servidor quando foi escrito depois dele. */
function startingText(kind: JournalKind, day: string, server: string, serverAt: string) {
  try {
    const raw = localStorage.getItem(journalKey(kind, day));
    const draft = raw ? (JSON.parse(raw) as Draft) : null;
    if (draft && (!serverAt || draft.at > serverAt)) return draft.body;
  } catch {
    // Sem armazenamento, vale o que veio do servidor.
  }
  return server;
}

/**
 * O texto do dia (diário ou reflexão do devocional). Cada pausa na escrita guarda um rascunho no
 * aparelho e põe o texto na fila, que envia quando houver internet; reenviar não duplica (o dia é a
 * chave) e texto vazio apaga o dia.
 */
const noSubscribe = () => () => {};
/** false no servidor e na hidratação, true depois: o rascunho do aparelho só existe no navegador. */
export const useBrowser = () => useSyncExternalStore(noSubscribe, () => true, () => false);

export function JournalEditor(props: EditorProps) {
  const browser = useBrowser();
  // Ao chegar no navegador o campo recomeça com o rascunho do aparelho, se houver um mais novo.
  const initial = browser ? startingText(props.kind, props.day, props.initial, props.initialAt) : props.initial;
  return <Editor key={String(browser)} {...props} initial={initial} />;
}

interface EditorProps {
  kind: JournalKind;
  day: string;
  initial: string;
  initialAt: string;
  label: string;
  placeholder?: string;
}

function Editor({
  kind,
  day,
  initial,
  label,
  placeholder,
}: EditorProps) {
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const save = (value: string) => {
    const body = cleanJournal(value);
    try {
      localStorage.setItem(journalKey(kind, day), JSON.stringify({ body, at: new Date().toISOString() } satisfies Draft));
    } catch {
      // O envio pela fila continua valendo.
    }
    void enqueue({ id: crypto.randomUUID(), itemId: crypto.randomUUID(), type: "saveJournal", day, kind, body });
    setStatus("saved");
  };

  const change = (value: string) => {
    setText(value);
    setStatus("idle");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(value), 1200);
  };

  // Sair da tela com o texto ainda esperando a pausa não pode perdê-lo.
  const latest = useRef({ text, save });
  useEffect(() => {
    latest.current = { text, save };
  });
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        latest.current.save(latest.current.text);
      }
    },
    [],
  );

  return (
    <div className="flex flex-col gap-2">
      <RuledTextarea
        aria-label={label}
        value={text}
        minRows={8}
        maxLength={8000}
        placeholder={placeholder}
        onChange={(event) => change(event.target.value)}
        onBlur={() => {
          if (timer.current) {
            clearTimeout(timer.current);
            timer.current = undefined;
            save(text);
          }
        }}
      />
      <p role="status" className="text-[0.8125rem] text-ink-muted">
        {status === "saved" ? "Guardado. Vai para a nuvem quando houver internet." : "Guarda sozinho quando você para de escrever."}
      </p>
    </div>
  );
}
