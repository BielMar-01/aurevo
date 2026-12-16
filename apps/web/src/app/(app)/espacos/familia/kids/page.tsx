import {
  formatBRL,
  MISSION_RECURRENCES,
  missionPeriod,
  missionsToday,
  olderPending,
  todayInSaoPaulo,
} from "@aurevo/core";
import { ArrowLeft, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow } from "@/components/detail-row";
import { CheckField, Field, SelectField } from "@/components/fields";
import { PageHeader } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import { loadSharedSpaces } from "@/lib/server/couple";
import { balanceOf, earnedOn, loadKids } from "@/lib/server/kids";
import { createClient } from "@/lib/supabase/server";
import { Disclosure, ModalButton, Section } from "../../../dinheiro/ui";
import {
  addChild,
  addReward,
  approveMission,
  deleteMission,
  markCreditPaid,
  redeemReward,
  removeChild,
  removeReward,
  returnMission,
  revokeDevice,
  setDailyCap,
  setKidsPin,
} from "./actions";
import { PairingCode } from "./kids-devices";
import { EnterKidsButton, MissionForm, RewardForm } from "./kids-forms";
import { SpaceTabs } from "../../space-tabs";

export const metadata: Metadata = { title: "Modo Kids" };

const STATE_LABEL = {
  todo: "A fazer",
  pending: "Aguardando aprovação",
  approved: "Aprovada",
  returned: "Para fazer de novo",
};

function Decide({ id, period, title }: { id: string; period: string; title: string }) {
  return (
    <div className="flex w-full flex-wrap gap-2">
      <ActionButton action={approveMission.bind(null, id, period)}>
        Aprovar<span className="sr-only"> {title}</span>
      </ActionButton>
      <ActionButton action={returnMission.bind(null, id, period)} className="button-ghost">
        Pedir para refazer<span className="sr-only"> {title}</span>
      </ActionButton>
    </div>
  );
}

export default async function GuardianKidsPage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) redirect("/espacos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const { family } = await loadSharedSpaces(supabase, data.claims.sub);
  if (!family?.isGuardian) redirect("/espacos");

  const [kids, pin, devices] = await Promise.all([
    loadKids(supabase, family),
    supabase.rpc("has_kids_pin"),
    supabase.rpc("kids_device_list", { p_space: family.spaceId }),
  ]);
  if (pin.error || devices.error) throw new Error("kids_unavailable");
  const paired = devices.data as { id: string; member_id: string; paired_at: string; last_seen_at: string }[];
  const dayOf = (at: string) => shortDay(todayInSaoPaulo(new Date(at)));
  const credits = kids.ledger.filter((e) => e.moneyCents > 0 && !e.paidAt);
  const childName = new Map(family.children.map((c) => [c.memberId, c.name]));
  const today = missionsToday(kids.missions, kids.checks, kids.today);
  const older = olderPending(kids.missions, kids.checks, kids.today);

  return (
    <>
      <SpaceTabs current="/espacos/familia/kids" />
      <PageHeader title="Modo Kids" subtitle="Tarefas das crianças, com você no controle." />
      <Link href="/espacos" className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para Espaços
      </Link>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Section title="PIN do responsável">
          <p className="mt-1 text-ink-muted">
            {pin.data
              ? "É pedido para sair do modo criança. 5 erros bloqueiam por 15 minutos."
              : "Crie um PIN de 4 números para poder usar o modo criança."}
          </p>
          <ModalButton label={pin.data ? "Trocar o PIN" : "Criar PIN"} variant={pin.data ? "link" : "primary"}>
            <ActionForm action={setKidsPin} submitLabel="Salvar PIN" successMessage="PIN salvo.">
              <Field label="Novo PIN (4 números)" name="pin" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required />
              <Field label="Repita o PIN" name="confirmation" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required />
            </ActionForm>
          </ModalButton>
        </Section>

        {family.children.map((child) => {
          const missions = today.filter((m) => m.memberId === child.memberId);
          const waiting = older.filter((m) => m.memberId === child.memberId);
          const balance = balanceOf(kids.ledger, child.memberId);
          const earned = earnedOn(kids.ledger, child.memberId, kids.today);
          const affordable = kids.rewards.filter((r) => r.cost <= balance);
          const own = paired.filter((d) => d.member_id === child.memberId);
          return (
            <Section key={child.memberId} title={child.name}>
              <p className="mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-aura px-4 py-1 font-display text-lg font-semibold text-on-aura">
                  <Star aria-hidden className="size-5" />
                  {balance} pontos
                </span>
                <span className="text-[0.8125rem] text-ink-muted">
                  Hoje: {earned} de {kids.dailyCap} pontos do teto diário.
                </span>
              </p>
              <ul className="mt-2 divide-y divide-line">
                {missions.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2 py-3">
                    <div className="w-full">
                      <DetailRow
                        title={m.title}
                        summary={
                          <span className="block w-full">
                            <span className="block font-semibold break-words">{m.title}</span>
                            <span className="block text-[0.8125rem] text-ink-muted">
                              {m.points === 0 ? "Obrigação" : `Extra, ${m.points} pontos`} ·{" "}
                              {MISSION_RECURRENCES[m.recurrence]} · {STATE_LABEL[m.state]}
                              {m.state === "approved" && m.granted > 0 && ` (+${m.granted})`}
                              {m.state === "approved" && m.granted < m.points && " (teto do dia)"}
                            </span>
                          </span>
                        }
                      >
                        <ModalButton label={`Editar missão ${m.title}`} variant="ghost">
                          <MissionForm
                            // Depois de salvar, o formulário volta com os valores novos.
                            key={`${m.title}-${m.points}-${m.recurrence}`}
                            child={child.memberId}
                            mission={m}
                          />
                        </ModalButton>
                        <ConfirmDeleteButton
                          action={deleteMission.bind(null, m.id)}
                          label={`Excluir missão: ${m.title}`}
                          question={`Excluir a missão "${m.title}"? Os pontos já dados continuam.`}
                          text="Excluir missão"
                        />
                      </DetailRow>
                    </div>
                    {m.state === "pending" && (
                      <Decide
                        id={m.id}
                        title={m.title}
                        // O período de hoje: pode haver outra marcação antiga da mesma missão.
                        period={missionPeriod(m.recurrence, kids.today)}
                      />
                    )}
                  </li>
                ))}
                {waiting.map((m) => (
                  <li key={`${m.id}-${m.period}`} className="flex flex-wrap items-center gap-2 py-3">
                    <p className="w-full font-semibold break-words">
                      {m.title}{" "}
                      <span className="font-normal text-ink-muted">
                        {m.recurrence === "once" ? "" : `de ${shortDay(m.period)}`} · aguardando aprovação
                      </span>
                    </p>
                    <Decide id={m.id} period={m.period} title={m.title} />
                  </li>
                ))}
              </ul>
              {missions.length === 0 && waiting.length === 0 && (
                <p className="text-ink-muted">Nenhuma missão ainda.</p>
              )}
              <ModalButton label={`Nova missão para ${child.name}`} variant="primary">
                <MissionForm child={child.memberId} operationId={randomUUID()} />
              </ModalButton>
              {affordable.length > 0 && (
                <ModalButton label={`Trocar pontos de ${child.name}`} variant="ghost">
                  <ActionForm action={redeemReward} submitLabel="Confirmar troca" successMessage="Troca registrada." initialOperationId={randomUUID()}>
                    <input type="hidden" name="child" value={child.memberId} />
                    <SelectField
                      label="Recompensa"
                      name="reward"
                      options={affordable.map((r) => ({ value: r.id, label: `${r.title} (${r.cost})` }))}
                    />
                  </ActionForm>
                </ModalButton>
              )}
              <Disclosure label={`Aparelho próprio de ${child.name}${own.length > 0 ? ` (${own.length})` : ""}`}>
                <p className="text-[0.8125rem] text-ink-muted">
                  Em teste: use só com crianças da sua família. O aparelho conectado mostra apenas o
                  nome, as missões, os pontos e as recompensas de {child.name}, sem conta e sem nada
                  dos adultos. Você pode desligar quando quiser.
                </p>
                <ul className="divide-y divide-line">
                  {own.map((d, index) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                      <p className="min-w-0 flex-1 font-semibold">
                        Aparelho {index + 1}
                        <span className="block text-[0.8125rem] font-normal text-ink-muted">
                          Conectado em {dayOf(d.paired_at)} · usado pela última vez em {dayOf(d.last_seen_at)}
                        </span>
                      </p>
                      <ActionButton
                        action={revokeDevice.bind(null, d.id)}
                        question={`Desligar este aparelho de ${child.name}? Ele deixa de ver as missões.`}
                        className="button-ghost"
                      >
                        Desligar<span className="sr-only"> o aparelho {index + 1}</span>
                      </ActionButton>
                    </li>
                  ))}
                </ul>
                <PairingCode memberId={child.memberId} name={child.name} />
              </Disclosure>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <EnterKidsButton memberId={child.memberId} name={child.name} />
                <ActionButton
                  action={removeChild.bind(null, child.memberId)}
                  question={`Remover o perfil de ${child.name}? As missões, os pontos e o histórico serão apagados de vez.`}
                  className="min-h-11 px-3 text-[0.8125rem] font-semibold text-ink-muted underline"
                >
                  Remover perfil de {child.name}
                </ActionButton>
              </div>
            </Section>
          );
        })}

        <Section title="Teto de pontos por dia">
          <p className="mt-1 text-ink-muted">
            Cada criança ganha no máximo {kids.dailyCap} pontos por dia, contando o dia da aprovação.
          </p>
          <ModalButton label="Mudar o teto">
            <ActionForm key={kids.dailyCap} action={setDailyCap} submitLabel="Salvar teto" successMessage="Teto salvo.">
              <input type="hidden" name="space" value={family.spaceId} />
              <Field label="Pontos por dia" name="cap" type="number" min={1} max={500} defaultValue={kids.dailyCap} required />
            </ActionForm>
          </ModalButton>
        </Section>

        <Section title="Loja de recompensas">
          {kids.rewards.length === 0 && <p className="mt-2 text-ink-muted">Nenhuma recompensa ainda.</p>}
          <ul className="divide-y divide-line">
            {kids.rewards.map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-2">
                <p className="min-w-0 flex-1 font-semibold break-words">
                  {r.title}
                  <span className="block text-[0.8125rem] font-normal text-ink-muted">
                    {r.cost} pontos
                    {r.moneyCents > 0 && ` · crédito de ${formatBRL(r.moneyCents)}`}
                  </span>
                </p>
                <ConfirmDeleteButton
                  action={removeReward.bind(null, r.id)}
                  label={`Excluir recompensa: ${r.title}`}
                  question={`Excluir a recompensa "${r.title}"?`}
                />
              </li>
            ))}
          </ul>
          <ModalButton label="Nova recompensa" variant="primary">
            <ActionForm action={addReward} submitLabel="Criar recompensa" successMessage="Recompensa criada.">
              <RewardForm space={family.spaceId} />
            </ActionForm>
          </ModalButton>
        </Section>

        {credits.length > 0 && (
          <Section title="Créditos a pagar">
            <p className="mt-1 text-ink-muted">A Aurevo não movimenta dinheiro: pague por fora e marque aqui.</p>
            <ul className="divide-y divide-line">
              {credits.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                  <p className="min-w-0 flex-1 font-semibold break-words">
                    {childName.get(c.memberId)}: {formatBRL(c.moneyCents)}
                    <span className="block text-[0.8125rem] font-normal text-ink-muted">
                      {c.reason} · {shortDay(c.day)}
                    </span>
                  </p>
                  <ActionButton action={markCreditPaid.bind(null, c.id)} className="button-ghost">
                    Marcar como pago
                  </ActionButton>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Perfis de criança">
          <ModalButton label="Adicionar criança" variant="primary">
            <ActionForm action={addChild} submitLabel="Criar perfil" successMessage="Perfil criado.">
              <input type="hidden" name="space" value={family.spaceId} />
              <Field label="Nome ou apelido" name="name" maxLength={40} required />
              <p className="text-[0.8125rem] text-ink-muted">
                Guardamos só este nome, as missões e os pontos. Não pedimos idade, e-mail nem foto,
                não há anúncios nem criação de perfil de consumo. Os adultos da Família veem esses
                dados. Você pode apagar tudo quando quiser.
              </p>
              <CheckField
                label="Sou responsável legal pela criança (ou tenho autorização) e concordo com esse uso"
                name="consent"
                required
              />
            </ActionForm>
          </ModalButton>
        </Section>
      </div>
    </>
  );
}
