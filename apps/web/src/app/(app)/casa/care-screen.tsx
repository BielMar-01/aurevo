"use client";

import {
  CARE_KIND_KEYS,
  CARE_KINDS,
  CARE_TAGS,
  CARE_TEMPLATES,
  carePlan,
  careKindOf,
  defaultSpace,
  dueAtFromDay,
  hasTag,
  MAX_CARE_SUBJECT,
  splitTasks,
  todayInSaoPaulo,
  visibleTasks,
  type CareKind,
} from "@aurevo/core";
import { useState } from "react";
import { Field, SelectField } from "@/components/fields";
import { EmptyState, PageHeader } from "@/components/page-header";
import { enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { notify } from "@/lib/undo";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { TaskList } from "../hoje/task-list";

const CUSTOM = "custom";

/** Manutenção da casa, cuidados dos bichos e garantias: tarefas comuns com uma etiqueta. */
export function CareScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, banner } = useOfflineData(userId);
  const [kind, setKind] = useState<CareKind>("home");
  const [choice, setChoice] = useState("0");
  const [custom, setCustom] = useState("");
  const [subject, setSubject] = useState("");
  const [day, setDay] = useState(() => todayInSaoPaulo());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const templates = CARE_TEMPLATES[kind];
  const isWarranty = kind === "warranty";

  const care = view ? visibleTasks(view.tasks, today).filter((t) => !t.doneAt && CARE_TAGS.some((tag) => hasTag(t.tags, tag))) : [];
  const split = splitTasks(care, today);

  function pick(next: CareKind) {
    setKind(next);
    setChoice("0");
    setError(undefined);
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const template = choice === CUSTOM ? { title: custom.trim(), everyMonths: 0 } : templates[Number(choice)];
    if (!template || !template.title) return setError("Escreva o que precisa ser feito.");
    if (isWarranty && !subject.trim()) return setError("Diga qual é o produto.");
    const plan = carePlan(kind, template, subject, day, todayInSaoPaulo());
    setBusy(true);
    setError(undefined);
    const queued = await enqueue({
      id: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      type: "create",
      kind: "task",
      title: plan.title,
      dueAt: dueAtFromDay(plan.day)!,
      createdAt: new Date().toISOString(),
      tags: plan.tags,
      ...(plan.repeat ? { repeat: plan.repeat } : {}),
      ...(plan.every ? { every: plan.every } : {}),
    });
    setBusy(false);
    if (!queued) return setError("Não consegui guardar neste aparelho. Libere espaço e tente de novo.");
    notify(`Criado: ${plan.title}.`);
    setSubject("");
    setCustom("");
  }

  return (
    <>
      <PageHeader title="Casa e pets" />
      <SyncBanner {...banner} />
      <div className="mx-auto max-w-2xl">
        <form onSubmit={(e) => void add(e)} aria-label="Novo cuidado" className="card mb-4 flex flex-col gap-3">
          <h2 className="font-display text-2xl font-semibold">Novo cuidado</h2>
          <p className="text-ink-muted">
            Vira uma tarefa com lembrete, repetida quando faz sentido. Você ajusta depois como qualquer tarefa.
          </p>
          <div role="group" aria-label="Tipo de cuidado" className="flex flex-wrap gap-1.5">
            {CARE_KIND_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={k === kind}
                onClick={() => pick(k)}
                className={`min-h-11 rounded-full px-4 text-[0.8125rem] font-semibold ${k === kind ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
              >
                {CARE_KINDS[k].label}
              </button>
            ))}
          </div>
          {!isWarranty && (
            <SelectField
              label="O que fazer"
              name="what"
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              options={[
                ...templates.map((t, i) => ({
                  value: String(i),
                  label: `${t.title}${t.everyMonths ? (t.everyMonths === 1 ? " (todo mês)" : t.everyMonths === 12 ? " (todo ano)" : ` (a cada ${t.everyMonths} meses)`) : ""}`,
                })),
                { value: CUSTOM, label: "Outro (escrever)" },
              ]}
            />
          )}
          {choice === CUSTOM && !isWarranty && (
            <Field label="O que fazer" name="custom" value={custom} maxLength={80} onChange={(e) => setCustom(e.target.value)} />
          )}
          <Field
            label={CARE_KINDS[kind].subject}
            name="subject"
            value={subject}
            maxLength={MAX_CARE_SUBJECT}
            autoComplete="off"
            onChange={(e) => setSubject(e.target.value)}
          />
          <Field label={isWarranty ? "A garantia vence em" : "Primeira vez em"} name="day" type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
          {error && (
            <p role="alert" className="font-semibold text-negative">
              {error}
            </p>
          )}
          <button type="submit" className="button-primary" disabled={busy}>
            {busy ? "Criando…" : "Criar o cuidado"}
          </button>
        </form>

        {view ? (
          care.length === 0 ? (
            <EmptyState>Nenhum cuidado criado ainda. Os que você criar aparecem aqui, com a data de cada um.</EmptyState>
          ) : (
            <section aria-label="Cuidados em aberto">
              <h2 className="mb-2 font-display text-2xl font-semibold">Cuidados em aberto</h2>
              <p className="mb-2 text-[0.8125rem] text-ink-muted">
                {care.filter((t) => careKindOf(t.tags) === "home").length} da casa ·{" "}
                {care.filter((t) => careKindOf(t.tags) === "pet").length} de pets ·{" "}
                {care.filter((t) => careKindOf(t.tags) === "warranty").length} garantias
              </p>
              <TaskList
                tasks={split.now}
                later={split.later}
                waiting={waiting}
                spaces={sharedSpacesIn(view)}
                people={{ couple: view.couple?.people, family: view.family?.people }}
                userId={userId}
                initial={defaultSpace(view)}
              />
            </section>
          )
        ) : (
          <EmptyState>{loading ? "Carregando…" : "Ainda não há dados neste aparelho. Conecte-se uma vez para carregar."}</EmptyState>
        )}
      </div>
    </>
  );
}
