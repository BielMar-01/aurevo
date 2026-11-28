import type { SupabaseClient } from "@supabase/supabase-js";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import type { SharedSpaceInfo } from "@/lib/server/couple";
import { createFamilySpace, leaveFamily, removeFamilyMember } from "./actions";
import { InviteBox } from "./invite-box";

const ROLE_LABEL = {
  owner: "Dono",
  guardian: "Responsável",
  member: "Membro",
  dependent: "Criança",
};

export function FamilySection({
  supabase,
  family,
}: {
  supabase: SupabaseClient;
  family: SharedSpaceInfo | null;
}) {
  if (!family) {
    return (
      <section className="card flex flex-col gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Família</h2>
          <p className="mt-1 text-ink-muted">
            Tarefas e listas de mais pessoas, e o Modo Kids. Recebeu um convite? Use o campo de
            código ou abra o link.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton action={createFamilySpace}>Criar espaço da Família</ActionButton>
        </div>
      </section>
    );
  }

  const mineIsOnlyAdult = family.others.length === 0;
  const leaveQuestion = !mineIsOnlyAdult
    ? "Sair da Família? O que você compartilhou continua no espaço."
    : family.children.length > 0
      ? "Você é o único adulto. Ao sair, a Família é apagada, inclusive os perfis das crianças, as missões e os pontos."
      : "Sair da Família? Como não há mais ninguém, o espaço e o que está nele serão apagados.";

  return (
    <section className="card flex flex-col gap-4">
      <h2 className="font-display text-2xl font-bold">Família</h2>
      <ul aria-label="Pessoas da Família" className="divide-y divide-line">
        <li className="py-2 font-semibold">Você</li>
        {family.others.map((member) => (
          <li key={member.memberId} className="flex flex-wrap items-center gap-2 py-2">
            <p className="min-w-0 flex-1 font-semibold break-words">
              {member.name}
              <span className="block text-[13px] font-normal text-ink-muted">
                {ROLE_LABEL[member.role]}
              </span>
            </p>
            {family.isOwner && (
              <ActionButton
                action={removeFamilyMember.bind(null, member.memberId)}
                question={`Tirar ${member.name} da Família? O que a pessoa compartilhou continua no espaço.`}
                className="min-h-11 px-2 text-[13px] font-semibold text-ink-muted underline"
              >
                Remover {member.name}
              </ActionButton>
            )}
          </li>
        ))}
        {family.children.map((child) => (
          <li key={child.memberId} className="py-2 font-semibold break-words">
            {child.name}
            <span className="block text-[13px] font-normal text-ink-muted">Criança</span>
          </li>
        ))}
      </ul>
      {family.isGuardian && (
        <>
          <InviteBox supabase={supabase} spaceId={family.spaceId} role="member" label="Convidar membro" spaceName="na sua Família" />
          {family.isOwner && (
            <InviteBox supabase={supabase} spaceId={family.spaceId} role="guardian" label="Convidar responsável" spaceName="na sua Família" />
          )}
          <p className="text-[13px] text-ink-muted">
            Responsável convida membros e cuida do Modo Kids. Membro usa e edita o que é
            compartilhado.
          </p>
          <Link href="/espacos/familia/kids" className="flex min-h-11 items-center justify-between font-semibold text-brand">
            Modo Kids
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        </>
      )}
      {/* Navegação completa: as listas funcionam sem internet. */}
      <a href="/listas#familia" className="flex min-h-11 items-center justify-between font-semibold text-brand">
        Listas da família
        <ChevronRight aria-hidden className="size-5" />
      </a>
      <div className="flex flex-wrap gap-2">
        <ActionButton action={leaveFamily.bind(null, family.spaceId)} question={leaveQuestion} className="button-ghost">
          Sair da Família
        </ActionButton>
      </div>
    </section>
  );
}
