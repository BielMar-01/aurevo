import { Heading, Stat, StatGrid } from "@/components/ui";
import { calculateFreeMoney, formatBRL } from "@aurevo/core";
import { Circle, CircleCheck, Lock, Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { DEMO_FREE_MONEY, DEMO_TASKS } from "./demo-data";
import { formatToday } from "./format";
import { TodayScreen } from "./today-screen";

export const metadata: Metadata = { title: "Hoje" };

const SPACE_CHIP = {
  Pessoal: "bg-brand-soft text-brand-soft-ink",
  Casal: "bg-space-couple-soft text-space-couple",
  Família: "bg-space-family-soft text-space-family",
};

export default async function TodayPage() {
  // A data é a do momento do acesso, não a do build.
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <TodayScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Hoje" aside={formatToday()} />
      <div className="flex flex-col gap-4">
        <StatGrid columns={2}>
          <Stat tone="deep" label="Dinheiro realmente livre" value={formatBRL(calculateFreeMoney(DEMO_FREE_MONEY).freeCents)} note="Até o fim do mês" />
          <Stat
            label="Tarefas"
            value={`${DEMO_TASKS.filter((t) => t.done).length} / ${DEMO_TASKS.length}`}
            progress={{ value: DEMO_TASKS.filter((t) => t.done).length, max: DEMO_TASKS.length, label: "Tarefas de hoje feitas" }}
          />
        </StatGrid>
        <section className="card">
          <Heading level={2}>Agenda e tarefas</Heading>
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
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[0.8125rem] text-ink-muted">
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
    </>
  );
}
