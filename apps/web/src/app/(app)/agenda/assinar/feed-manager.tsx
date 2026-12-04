"use client";

import { useState, useTransition } from "react";
import { CopyBox } from "@/components/copy-box";
import { createFeed, revokeFeed } from "./actions";

export interface Feed {
  id: string;
  createdAt: string;
}

const date = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export function FeedManager({ feeds }: { feeds: Feed[] }) {
  const [path, setPath] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <>
      <section aria-label="Nova assinatura" className="card mb-4 flex flex-col gap-3 py-3">
        <h2 className="font-display text-2xl font-semibold">Assinar no seu calendário</h2>
        <p className="text-ink-muted">
          O Google Agenda, o calendário da Apple e outros buscam o endereço sozinhos e se atualizam. Entram as suas tarefas e contas em aberto que têm data, sem valores em reais. Não entra o que outras pessoas compartilharam com você.
        </p>
        <p className="text-[0.8125rem] text-ink-muted">
          No Google Agenda: Outras agendas → Por URL, e cole o endereço. A atualização pode levar horas; é do aplicativo de calendário.
        </p>
        {error && <p role="alert" className="font-semibold text-negative">{error}</p>}
        <button
          type="button"
          className="button-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(undefined);
              const result = await createFeed();
              if (result.error) setError(result.error);
              else setPath(result.path);
            })
          }
        >
          {pending ? "Criando…" : "Criar o endereço de assinatura"}
        </button>
        {path && <CopyBox path={path} label="Endereço criado" />}
      </section>
      <section aria-label="Assinaturas ativas" className="card py-3">
        <h2 className="font-display text-2xl font-semibold">Assinaturas ativas</h2>
        {feeds.length === 0 ? (
          <p className="text-ink-muted">Nenhuma assinatura ativa.</p>
        ) : (
          <ul className="ruled">
            {feeds.map((feed) => (
              <li key={feed.id} className="flex items-center justify-between gap-2 py-2">
                <span>Criada em {date(feed.createdAt)}</span>
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`Desligar a assinatura criada em ${date(feed.createdAt)}`}
                  onClick={() => start(async () => void (await revokeFeed(feed.id)))}
                  className="min-h-11 px-3 font-semibold text-negative underline"
                >
                  Desligar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
