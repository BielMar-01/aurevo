import { calculateFreeMoney } from "@aurevo/core";
import { Circle, CircleCheck, Lock, Users } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { FreeMoneyCard } from "@/components/free-money-card";
import { EmptyState, PageHeader } from "@/components/page-header";
import { supabaseEnv } from "@/lib/supabase/env";
import { DEMO_FREE_MONEY, DEMO_TASKS } from "./demo-data";

export const metadata: Metadata = { title: "Hoje" };

const SPACE_CHIP = {
  Pessoal: "bg-brand-soft text-brand-soft-ink",
  Casal: "bg-space-couple-soft text-space-couple",
  Família: "bg-space-family-soft text-space-family",
};

export default async function TodayPage() {
  // A data é a do momento do acesso, não a do build.
  await connection();
  const today = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date());

  return (
    <>
      <PageHeader title="Hoje" aside={today} />
      {supabaseEnv() ? (
        <EmptyState>Nada para hoje ainda. Tarefas e hábitos chegam na próxima etapa.</EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          <FreeMoneyCard result={calculateFreeMoney(DEMO_FREE_MONEY)} />
          <section className="card">
            <h2 className="font-display text-2xl font-bold">Agenda e tarefas</h2>
            <ul className="mt-2 divide-y divide-line">
              {DEMO_TASKS.map((task) => {
                const personal = task.space === "Pessoal";
                const StateIcon = task.done ? CircleCheck : Circle;
                const ScopeIcon = personal ? Lock : Users;
                return (
                  <li key={task.title} className="flex items-center gap-3 py-3">
                    <StateIcon
                      role="img"
                      aria-label={task.done ? "Feita" : "A fazer"}
                      className={`size-6 shrink-0 ${task.done ? "text-brand" : "text-line-strong"}`}
                    />
                    <div>
                      <p className={task.done ? "text-ink-muted line-through" : "font-semibold"}>
                        {task.title}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
                        <span className={`rounded-full px-3 py-0.5 font-semibold ${SPACE_CHIP[task.space]}`}>
                          {task.space}
                        </span>
                        {task.when}
                        <span className="inline-flex items-center gap-1">
                          <ScopeIcon aria-hidden className="size-4" />
                          {personal ? "Só você" : "Compartilhado"}
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
