import { DAY_PERIODS, DAY_PERIOD_KEYS } from "@aurevo/core";
import type { Metadata } from "next";
import { Demo, SettingsPage, settingsSession } from "../parts";
import { PeriodsForm } from "./periods-form";

export const metadata: Metadata = { title: "Períodos do dia" };

export default async function PeriodsSettingsPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Períodos do dia" />;
  const profile = await session.supabase
    .from("profiles")
    .select("day_periods")
    .eq("id", session.userId)
    .single();
  if (profile.error) throw new Error("profile_unavailable");

  return (
    <SettingsPage title="Períodos do dia">
      <section className="card flex flex-col gap-3">
        <p className="text-ink-muted">
          Separe suas tarefas e hábitos em {DAY_PERIOD_KEYS.map((key) => DAY_PERIODS[key].label.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " e $1")}.
          Vale em todos os seus aparelhos.
        </p>
        <PeriodsForm on={profile.data.day_periods} />
        <ul className="list-disc space-y-1 pl-5 text-[0.8125rem] text-ink-muted">
          <li>Em Hoje, Tarefas e Hábitos, as listas ganham seções por período.</li>
          <li>Cada tarefa e cada hábito ganha o campo “Período do dia”.</li>
          <li>Tarefa com horário cai sozinha no período certo, se você não escolher outro.</li>
          <li>Desligar não apaga nada: o que você já escolheu fica guardado.</li>
        </ul>
        <dl className="grid grid-cols-3 gap-2 text-[0.8125rem]">
          {DAY_PERIOD_KEYS.map((key) => (
            <div key={key} className="rounded-md border border-line p-2">
              <dt className="font-semibold">{DAY_PERIODS[key].label}</dt>
              <dd className="text-ink-muted">{DAY_PERIODS[key].hint}</dd>
            </div>
          ))}
        </dl>
      </section>
    </SettingsPage>
  );
}
