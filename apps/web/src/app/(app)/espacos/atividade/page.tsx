import { Heading } from "@/components/ui";
import {
  describeActivity,
  groupActivity,
  SHARED_SPACES,
  todayInSaoPaulo,
  addDaysTo,
  type ActivityGroup,
  type ActivityRow,
  type SharedSpace,
} from "@aurevo/core";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import { loadSharedSpaces } from "@/lib/server/couple";
import { createClient } from "@/lib/supabase/server";
import { SpaceTabs } from "../space-tabs";

export const metadata: Metadata = { title: "Atividade" };

/** Quantos registros a tela lê: o resto continua guardado por 90 dias. */
const SHOWN = 300;

const clock = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function dayTitle(day: string, today: string) {
  if (day === today) return "Hoje";
  return day === addDaysTo(today, -1) ? "Ontem" : shortDay(day);
}

/** Quem criou, concluiu ou excluiu o que é compartilhado. Só online. */
export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ espaco?: string }>;
}) {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return (
      <>
        <SpaceTabs current="/espacos/atividade" />
        <PageHeader title="Atividade" subtitle="O que aconteceu nos seus espaços." />
        <EmptyState>Entre com uma conta para ver a atividade.</EmptyState>
      </>
    );
  }
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const userId = data.claims.sub;
  const shared = await loadSharedSpaces(supabase, userId);

  const mine = (["couple", "family"] as const).filter((key) => shared[key]);
  const asked = (await searchParams).espaco as SharedSpace | undefined;
  const only = asked && mine.includes(asked) ? asked : null;
  const spaceIds = (only ? [only] : mine).map((key) => shared[key]!.spaceId);

  let groups: ActivityGroup[] = [];
  let full = false;
  let lists = new Map<string, string>();
  if (spaceIds.length > 0) {
    const [log, named] = await Promise.all([
      // A RLS só entrega o que é dos espaços em que a pessoa está.
      supabase
        .from("activity_log")
        .select("id, space_id, actor_id, action, kind, title, list, target_id, at")
        .in("space_id", spaceIds)
        .order("id", { ascending: false })
        .limit(SHOWN),
      supabase.from("lists").select("id, name").in("space_id", spaceIds),
    ]);
    if (log.error || named.error) throw new Error("activity_unavailable");
    full = log.data.length === SHOWN;
    lists = new Map(named.data.map((list) => [list.id, list.name]));
    groups = groupActivity(
      log.data.map(
        (row): ActivityRow => ({
          id: row.id,
          spaceId: row.space_id,
          actorId: row.actor_id,
          action: row.action,
          kind: row.kind,
          title: row.title,
          list: row.list,
          targetId: row.target_id,
          at: row.at,
        }),
      ),
    );
  }

  const people = new Map(
    mine.flatMap((key) => shared[key]!.others.map((m) => [m.userId, m.name] as const)),
  );
  const nameOf = (id: string | null, me: string) =>
    id === userId ? me : ((id && people.get(id)) ?? "Ex-membro");
  const spaceName = new Map(mine.map((key) => [shared[key]!.spaceId, SHARED_SPACES[key]]));

  const today = todayInSaoPaulo();
  const days: { day: string; entries: ActivityGroup[] }[] = [];
  for (const group of groups) {
    const day = todayInSaoPaulo(new Date(group.at));
    if (days.at(-1)?.day !== day) days.push({ day, entries: [] });
    days.at(-1)!.entries.push(group);
  }

  return (
    <>
      <SpaceTabs current="/espacos/atividade" />
      <PageHeader title="Atividade" subtitle="O que aconteceu nos seus espaços." />
      <Link href="/espacos" className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para Espaços
      </Link>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <p className="text-ink-muted">
          O que foi feito no que é compartilhado, nos últimos 90 dias. O que é “Só você” não aparece
          aqui, e entradas e saídas da conta não são registradas.
        </p>
        {mine.length > 1 && (
          <nav aria-label="Escolher o espaço" className="flex flex-wrap gap-2">
            {[null, ...mine].map((key) => (
              <Link
                key={key ?? "all"}
                href={key ? `/espacos/atividade?espaco=${key}` : "/espacos/atividade"}
                aria-current={key === only ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-4 font-semibold ${key === only ? "bg-brand text-on-brand" : "bg-surface-300"}`}
              >
                {key ? SHARED_SPACES[key] : "Tudo"}
              </Link>
            ))}
          </nav>
        )}
        {mine.length === 0 ? (
          <EmptyState>A atividade aparece quando você tiver um Casal ou uma Família.</EmptyState>
        ) : days.length === 0 ? (
          <EmptyState>Nada por aqui ainda. O que for compartilhado aparece nesta tela.</EmptyState>
        ) : (
          days.map(({ day, entries }) => (
            <section key={day} className="card">
              <Heading level={2}>{dayTitle(day, today)}</Heading>
              <ul className="ruled mt-1">
                {entries.map((group) => (
                  <li key={group.id} className="py-2">
                    <p className="break-words">
                      {describeActivity(group, {
                        actor: nameOf(group.actorId, "Você"),
                        target: group.targetId && nameOf(group.targetId, "você"),
                        lists,
                      })}
                    </p>
                    {group.titles.length > 1 && (
                      <p className="font-display text-lg break-words">{group.titles.join(", ")}</p>
                    )}
                    <p className="text-[0.8125rem] text-ink-muted">
                      {clock.format(new Date(group.at))}
                      {mine.length > 1 && !only && ` · ${spaceName.get(group.spaceId)}`}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        {full && (
          <p className="text-[0.8125rem] text-ink-muted">Aparecem os {SHOWN} registros mais recentes.</p>
        )}
      </div>
    </>
  );
}
