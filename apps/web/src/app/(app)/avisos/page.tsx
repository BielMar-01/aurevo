import { Heading } from "@/components/ui";
import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_KINDS,
  type NotificationKind,
  type NotificationPrefs,
} from "@aurevo/core";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Fragment } from "react";
import { ActionForm } from "@/components/action-form";
import { CheckField, SelectField } from "@/components/fields";
import { EmptyState, PageHeader } from "@/components/page-header";
import { vapidKeys } from "@/lib/server/push";
import { createClient } from "@/lib/supabase/server";
import { saveNotificationSettings } from "./actions";
import { DevicePanel } from "./device-panel";

export const metadata: Metadata = { title: "Avisos" };

const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${h}h` }));
const WEEKDAY_OPTIONS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
].map((label, day) => ({ value: String(day), label }));

export default async function NotificationsPage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return (
      <>
        <PageHeader title="Avisos" subtitle="Lembretes e alertas que importam." />
        <EmptyState>Entre com uma conta para configurar os avisos.</EmptyState>
      </>
    );
  }
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const saved = await supabase
    .from("notification_settings")
    .select(
      "enabled, types_off, quiet_start, quiet_end, reminder_hour, habit_hour, show_values, weekly_day, weekly_hour, day_summary_hour",
    )
    .eq("user_id", data.claims.sub)
    .maybeSingle();
  if (saved.error) throw new Error("settings_unavailable");
  const prefs: NotificationPrefs = saved.data
    ? {
        enabled: saved.data.enabled,
        typesOff: saved.data.types_off,
        quietStart: saved.data.quiet_start,
        quietEnd: saved.data.quiet_end,
        reminderHour: saved.data.reminder_hour,
        habitHour: saved.data.habit_hour,
        showValues: saved.data.show_values,
        weeklyDay: saved.data.weekly_day,
        weeklyHour: saved.data.weekly_hour,
        daySummaryHour: saved.data.day_summary_hour,
      }
    : DEFAULT_NOTIFICATION_PREFS;
  const keys = vapidKeys();
  const hour = (label: string, name: string, value: number) => (
    <SelectField label={label} name={name} options={HOURS} defaultValue={String(value)} />
  );

  return (
    <>
      <PageHeader title="Avisos" subtitle="Lembretes e alertas que importam." />
      <Link href="/espacos" className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para Espaços
      </Link>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        {keys ? (
          <DevicePanel publicKey={keys.publicKey} />
        ) : (
          <p className="card">
            Os avisos com o app fechado ainda não estão configurados no servidor. As escolhas abaixo
            já podem ser salvas.
          </p>
        )}
        <section className="card">
          <Heading level={2}>O que avisar</Heading>
          <p className="mt-1 mb-3 text-ink-muted">
            Vale para todos os seus aparelhos. O que é “Só você” nunca avisa outra pessoa. O horário é
            o de Brasília, e um aviso pode atrasar cerca de 5 minutos.
          </p>
          <ActionForm
            action={saveNotificationSettings}
            submitLabel="Salvar preferências"
            successMessage="Preferências salvas."
          >
            {/* Depois de salvar, os campos voltam com o que ficou gravado. A chave fica neles,
                e não no formulário, para a confirmação não sumir. */}
            <Fragment key={JSON.stringify(prefs)}>
              <CheckField label="Receber avisos" name="enabled" defaultChecked={prefs.enabled} />
              <fieldset className="flex flex-col gap-1 border-t border-line pt-2">
                <legend className="sr-only">Tipos de aviso</legend>
                {(Object.keys(NOTIFICATION_KINDS) as NotificationKind[]).map((kind) => (
                  <div key={kind}>
                    <CheckField
                      label={NOTIFICATION_KINDS[kind].label}
                      name="kind"
                      value={kind}
                      defaultChecked={!prefs.typesOff.includes(kind)}
                    />
                    <p className="pl-8 text-[0.8125rem] text-ink-muted">{NOTIFICATION_KINDS[kind].hint}</p>
                  </div>
                ))}
              </fieldset>
              {hour("Lembrar contas e tarefas às", "reminderHour", prefs.reminderHour)}
              {hour("Lembrar hábitos às", "habitHour", prefs.habitHour)}
              <SelectField
                label="Resumo da semana no dia"
                name="weeklyDay"
                options={WEEKDAY_OPTIONS}
                defaultValue={String(prefs.weeklyDay)}
              />
              {hour("Resumo da semana às", "weeklyHour", prefs.weeklyHour)}
              <SelectField
                label="Resumo do fim do dia"
                name="daySummaryHour"
                options={[{ value: "", label: "Desligado" }, ...HOURS]}
                defaultValue={prefs.daySummaryHour === null ? "" : String(prefs.daySummaryHour)}
              />
              <p className="-mt-2 text-[0.8125rem] text-ink-muted">
                Um aviso à hora escolhida com o que foi feito hoje e o que vem amanhã. Se cair no
                silêncio, não é enviado.
              </p>
              {hour("Silêncio começa às", "quietStart", prefs.quietStart)}
              {hour("Silêncio termina às", "quietEnd", prefs.quietEnd)}
              <p className="text-[0.8125rem] text-ink-muted">
                No silêncio, nada é enviado: o lembrete de uma tarefa marcada nesse período chega
                quando ele termina. Para não ter silêncio, escolha o mesmo horário nos dois.
              </p>
              <CheckField label="Mostrar valores em reais nos avisos" name="showValues" defaultChecked={prefs.showValues} />
              <p className="pl-8 text-[0.8125rem] text-ink-muted">
                O aviso aparece na tela bloqueada: quem olhar o aparelho vê o texto, inclusive os nomes
                das contas, tarefas e hábitos.
              </p>
            </Fragment>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
