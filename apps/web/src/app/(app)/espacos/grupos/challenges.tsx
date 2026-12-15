import { Heading } from "@/components/ui";
import { CHALLENGE_METRICS, challengeProgress, type Challenge, type GroupFeed } from "@aurevo/core";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Field, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { createChallenge, deleteChallenge } from "./actions";

const STATE_TEXT = { before: "Ainda não começou", running: "Em andamento", done: "Terminou" } as const;

/** Desafios do grupo: uma meta por pessoa num período curto. Sem ranking: cada um vê o próprio ritmo. */
export function Challenges({ spaceId, challenges, feed, isOwner }: { spaceId: string; challenges: Challenge[]; feed: GroupFeed; isOwner: boolean }) {
  if (challenges.length === 0 && !isOwner) return null;
  return (
    <section className="card flex flex-col gap-3" aria-labelledby="desafios">
      <Heading level={2} id="desafios">Desafios</Heading>
      {challenges.length === 0 && <p className="text-ink-muted">Nenhum desafio ainda. Crie um para o grupo fazer junto.</p>}
      {challenges.map((c) => {
        const p = challengeProgress(c, feed);
        const unit = CHALLENGE_METRICS[c.metric].unit;
        return (
          <article key={c.id} aria-label={c.title} className="flex flex-col gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
            <h3 className="font-semibold break-words">{c.title}</h3>
            <p className="text-[0.8125rem] text-ink-muted">
              {shortDay(c.startDay)} a {shortDay(c.endDay)} · {STATE_TEXT[p.state]}
              {p.state === "running" && ` · ${p.daysLeft === 1 ? "último dia" : `faltam ${p.daysLeft} dias`}`} · meta de {c.target} {unit} por pessoa
            </p>
            <p className="font-semibold">Juntos: {p.teamCount} de {p.teamTarget} {unit}</p>
            <ul className="flex flex-col gap-2">
              {p.members.map((m) => (
                <li key={m.memberId}>
                  <div className="flex justify-between gap-2 text-[0.8125rem]">
                    <span className="min-w-0 break-words font-semibold">{m.name}{m.isMe ? " (você)" : ""}</span>
                    <span className="text-ink-muted">{m.hidden ? "não compartilha" : `${m.count} de ${c.target}`}</span>
                  </div>
                  <div role="progressbar" aria-label={`${m.name} em ${c.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.percent} className="h-2 overflow-hidden rounded-full bg-surface-300">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${m.percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            {isOwner && (
              <ActionButton action={deleteChallenge.bind(null, spaceId, c.id)} question="Apagar este desafio para todos?" className="button-ghost self-start">
                Apagar {c.title}
              </ActionButton>
            )}
          </article>
        );
      })}
      {isOwner && (
        <details className="border-t border-line pt-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Criar um desafio</summary>
          <ActionForm action={createChallenge.bind(null, spaceId)} submitLabel="Criar o desafio" successMessage="Desafio criado.">
            <Field label="Nome do desafio" name="title" maxLength={60} placeholder="30 dias de corrida" autoComplete="off" required />
            <SelectField label="O que conta" name="metric" options={Object.entries(CHALLENGE_METRICS).map(([value, m]) => ({ value, label: m.label }))} />
            <Field label="Meta de cada pessoa" name="target" type="number" min={1} max={200} defaultValue={12} required />
            <Field label="Começa em" name="start" type="date" required />
            <Field label="Termina em" name="end" type="date" required />
          </ActionForm>
          <p className="mt-2 text-[0.8125rem] text-ink-muted">Conta só o que cada pessoa já escolheu mostrar ao grupo. No máximo 60 dias.</p>
        </details>
      )}
    </section>
  );
}
