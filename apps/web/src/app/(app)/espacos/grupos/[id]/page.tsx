import {
  formatWorkoutTime,
  groupTotals,
  summarizeMember,
  type HabitSummary,
  type MemberSummary,
} from "@aurevo/core";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { DetailRow } from "@/components/detail-row";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadChallenges, loadGroup } from "@/lib/server/groups";
import { createClient } from "@/lib/supabase/server";
import { InviteBox } from "../../invite-box";
import { deleteGroup, leaveGroup, removeGroupMember, renameGroup } from "../actions";
import { Challenges } from "../challenges";
import { SharePanel } from "../share-panel";
import { Strip } from "../strip";

export const metadata: Metadata = { title: "Grupo", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function HabitRow({ habit }: { habit: HabitSummary }) {
  const streak =
    habit.streak > 0
      ? plural(habit.streak, habit.streakUnit === "weeks" ? "semana seguida" : "dia seguido", habit.streakUnit === "weeks" ? "semanas seguidas" : "dias seguidos")
      : null;
  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="min-w-0 font-semibold break-words">{habit.title}</span>
        {streak && <span className="text-[0.8125rem] font-semibold text-brand">{streak}</span>}
      </div>
      {habit.goal ? (
        <div className="flex flex-col gap-1">
          <div
            role="progressbar"
            aria-label={`Meta de ${habit.title}`}
            aria-valuenow={habit.goal.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 overflow-hidden rounded-full bg-surface-300"
          >
            <div className="bar-x h-full rounded-full bg-brand" style={{ width: `${habit.goal.percent}%` }} />
          </div>
          <p className="text-[0.8125rem] text-ink-muted">
            {habit.goal.done} de {habit.goal.target}
            {habit.goal.unit ? ` ${habit.goal.unit}` : ""}
            {habit.goal.complete
              ? " · meta cumprida"
              : habit.goal.ahead >= 0
                ? " · no ritmo"
                : ` · ${-habit.goal.ahead} abaixo do ritmo`}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <Strip days={habit.strip} label={habit.title} />
          <span className="text-[0.8125rem] text-ink-muted">{plural(habit.week, "dia", "dias")} na semana</span>
        </div>
      )}
    </li>
  );
}

function MemberCard({ member }: { member: MemberSummary }) {
  const { week } = member.workouts;
  return (
    <article aria-label={member.name} className="card flex flex-col gap-2">
      <h3 className="font-display text-2xl font-semibold break-words">
        {member.name}
        {member.isMe && <span className="ml-2 text-[0.8125rem] font-normal text-ink-muted">você</span>}
        {member.isOwner && <span className="ml-2 text-[0.8125rem] font-normal text-ink-muted">criou o grupo</span>}
      </h3>
      {member.sharesNothing && <p className="text-ink-muted">Ainda não compartilha nada.</p>}
      {member.habits.length > 0 && <ul className="ruled">{member.habits.map((h) => <HabitRow key={h.id} habit={h} />)}</ul>}
      {member.workouts.shared && (
        <div className="flex flex-col gap-1 border-t border-rule pt-2">
          <span className="font-semibold">Treinos</span>
          <div className="flex flex-wrap items-center gap-3">
            <Strip days={member.workouts.strip} label="Treinos" />
            <span className="text-[0.8125rem] text-ink-muted">
              {week.count === 0
                ? "Nenhum treino na semana"
                : `${plural(week.count, "treino", "treinos")} · ${formatWorkoutTime(week.seconds)} · ${plural(week.sets, "série", "séries")}`}
            </span>
          </div>
        </div>
      )}
    </article>
  );
}

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  if (!supabase) redirect("/espacos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");

  const group = await loadGroup(supabase, data.claims.sub, id).catch(() => undefined);
  if (group === undefined) {
    return (
      <>
        <PageHeader title="Grupo" />
        <EmptyState>Não consegui carregar o grupo. Atualize a página para tentar de novo.</EmptyState>
      </>
    );
  }
  if (group === null) notFound();

  const challenges = await loadChallenges(supabase, group.id).catch(() => []);
  const members = group.feed.members.map((m) => summarizeMember(m, group.feed.today));
  const totals = groupTotals(members);
  // Quem lê primeiro é a própria pessoa.
  members.sort((a, b) => Number(b.isMe) - Number(a.isMe));
  const me = members.find((m) => m.isMe);

  return (
    <>
      <Link href="/espacos" className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-brand">
        <ChevronLeft aria-hidden className="size-5" />
        Espaços
      </Link>
      <PageHeader title={group.name} aside={plural(members.length, "pessoa", "pessoas")} />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <p className="sticky-note" role="status">
          <span className="font-display text-xl font-semibold">Nos últimos 7 dias</span>
          <span className="block">
            {plural(totals.habitMarks, "marcação", "marcações")} de hábitos ·{" "}
            {plural(totals.workouts, "treino", "treinos")} ·{" "}
            {plural(totals.activeToday, "pessoa ativa", "pessoas ativas")} hoje
          </span>
        </p>

        <div className="stagger flex flex-col gap-4">
          {members.map((member) => (
            <MemberCard key={member.memberId} member={member} />
          ))}
        </div>

        <Challenges spaceId={group.id} challenges={challenges} feed={group.feed} isOwner={group.isOwner} />

        <SharePanel
          spaceId={group.id}
          workouts={me?.workouts.shared ?? false}
          habits={group.myHabits}
        />

        {group.isOwner && (
          <section className="card flex flex-col gap-3" aria-labelledby="convidar">
            <h2 id="convidar" className="font-display text-2xl font-semibold">
              Convidar pessoas
            </h2>
            <p className="text-ink-muted">
              Até 20 pessoas. Quem receber o código ou o link entra no grupo, sem ver nada além do que
              cada um escolher mostrar.
            </p>
            <InviteBox supabase={supabase} spaceId={group.id} role="member" label="Gerar convite" spaceName="no grupo" />
          </section>
        )}

        <section className="card flex flex-col gap-3" aria-labelledby="gerenciar">
          <h2 id="gerenciar" className="font-display text-2xl font-semibold">
            Gerenciar
          </h2>
          {group.isOwner && (
            <>
              <ActionForm action={renameGroup.bind(null, group.id)} submitLabel="Renomear" successMessage="Nome salvo." className="flex flex-wrap items-end gap-3">
                <label className="flex min-w-0 flex-1 flex-col gap-1 font-semibold">
                  Nome do grupo
                  <input className="field font-normal" name="name" defaultValue={group.name} maxLength={40} required />
                </label>
              </ActionForm>
              {group.people.some((p) => !p.isMe) && (
                <ul aria-label="Pessoas do grupo" className="divide-y divide-line">
                  {group.people
                    .filter((p) => !p.isMe)
                    .map((person) => (
                      <li key={person.memberId} className="py-1">
                        <DetailRow title={person.name} summary={<span className="font-semibold break-words">{person.name}</span>}>
                          <ActionButton
                            action={removeGroupMember.bind(null, group.id, person.memberId)}
                            question={`Tirar ${person.name} do grupo? A pessoa deixa de ver o grupo e leva as escolhas de compartilhamento embora.`}
                            className="button-ghost"
                          >
                            Remover {person.name}
                          </ActionButton>
                        </DetailRow>
                      </li>
                    ))}
                </ul>
              )}
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <ActionButton
              action={leaveGroup.bind(null, group.id)}
              question={
                members.length === 1
                  ? "Você é a única pessoa. Ao sair, o grupo é apagado."
                  : group.isOwner
                    ? "Sair do grupo? Quem está há mais tempo passa a ser o Dono. O que você mostrava deixa de aparecer."
                    : "Sair do grupo? O que você mostrava deixa de aparecer."
              }
              className="button-ghost"
            >
              Sair do grupo
            </ActionButton>
            {group.isOwner && (
              <ActionButton
                action={deleteGroup.bind(null, group.id)}
                question="Apagar o grupo para todos? Isso não pode ser desfeito. Seus hábitos e treinos continuam seus."
                className="button-ghost text-negative"
              >
                Apagar grupo
              </ActionButton>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
