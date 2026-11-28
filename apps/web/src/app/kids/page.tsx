import { missionsToday } from "@aurevo/core";
import { Star } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { KIDS_COOKIE } from "@/lib/kids-cookie";
import { loadSharedSpaces } from "@/lib/server/couple";
import { balanceOf, earnedOn, loadKids } from "@/lib/server/kids";
import { createClient } from "@/lib/supabase/server";
import { ExitKids } from "./exit-form";
import { MissionButton } from "./mission-button";

export const metadata: Metadata = { title: "Modo criança" };

export default async function KidsPage() {
  await connection();
  const memberId = (await cookies()).get(KIDS_COOKIE)?.value;
  const supabase = await createClient();
  if (!supabase || !memberId) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");

  const { family } = await loadSharedSpaces(supabase, data.claims.sub);
  const child = family?.isGuardian
    ? family.children.find((c) => c.memberId === memberId)
    : undefined;

  if (!family || !child) {
    // Perfil removido ou a pessoa deixou de ser responsável: só um adulto destrava.
    return (
      <main className="mx-auto max-w-xl px-4 py-8">
        <p className="card">Este perfil não está mais disponível. Chame um adulto.</p>
        <ExitKids />
      </main>
    );
  }

  const kids = await loadKids(supabase, family);
  const missions = missionsToday(
    kids.missions.filter((m) => m.memberId === child.memberId),
    kids.checks,
    kids.today,
  );
  const balance = balanceOf(kids.ledger, child.memberId);

  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[32px] leading-[38px] font-extrabold break-words">
          {child.name}
        </h1>
        <p className="inline-flex min-h-14 shrink-0 items-center gap-2 rounded-full bg-aura px-5 font-display text-2xl font-extrabold text-on-aura">
          <Star aria-hidden className="size-6" />
          {balance}
          <span className="sr-only">pontos</span>
        </p>
      </div>

      <section className="mt-4">
        <h2 className="font-display text-2xl font-bold">Missões de hoje</h2>
        {missions.length === 0 ? (
          <p className="card mt-3">Nenhuma missão por aqui hoje.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {missions.map((m) => (
              <MissionButton key={m.id} {...m} />
            ))}
          </ul>
        )}
        <p className="mt-2 text-ink-muted">
          Pontos de hoje: {earnedOn(kids.ledger, child.memberId, kids.today)} de {kids.dailyCap}.
        </p>
      </section>

      {kids.rewards.length > 0 && (
        <section className="card mt-6">
          <h2 className="font-display text-2xl font-bold">Recompensas</h2>
          <ul className="mt-2 divide-y divide-line">
            {kids.rewards.map((r) => (
              <li key={r.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span className="min-w-0 text-lg font-semibold break-words">{r.title}</span>
                <span className="shrink-0 rounded-full bg-surface-300 px-4 py-2 font-semibold">
                  {balance >= r.cost ? "Dá para trocar!" : `Faltam ${r.cost - balance}`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-ink-muted">Para trocar, peça a um adulto.</p>
        </section>
      )}
      <ExitKids />
    </main>
  );
}
