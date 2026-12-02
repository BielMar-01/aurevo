import type { SupabaseClient } from "@supabase/supabase-js";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { DetailRow } from "@/components/detail-row";
import type { SharedSpaceInfo } from "@/lib/server/couple";
import {
  createFamilySpace,
  leaveFamily,
  removeFamilyMember,
  setFamilyRole,
  transferFamilyOwnership,
} from "./actions";
import { InviteBox } from "./invite-box";

const LINK = "min-h-11 px-2 text-[0.8125rem] font-semibold text-ink-muted underline";

const ROLE_LABEL = {
  owner: "Dono",
  guardian: "Responsável",
  member: "Membro",
  dependent: "Criança",
};

export function FamilySection({
  supabase,
  family,
  awaiting,
}: {
  supabase: SupabaseClient;
  family: SharedSpaceInfo | null;
  /** Missões esperando um Responsável. */
  awaiting: number;
}) {
  if (!family) {
    return (
      <section className="card flex flex-col gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold">Família</h2>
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
      ? "Você é o único adulto. Ao sair, a Família é apagada, inclusive os perfis das crianças, as missões e os pontos. Suas contas e metas voltam a ser só suas."
      : "Sair da Família? Como não há mais ninguém, o espaço e o que está nele serão apagados. Suas contas e metas voltam a ser só suas.";

  return (
    <section className="card flex flex-col gap-4">
      <h2 className="font-display text-2xl font-semibold">Família</h2>
      <ul aria-label="Pessoas da Família" className="divide-y divide-line">
        <li className="py-2 font-semibold">Você</li>
        {family.others.map((member) => {
          const identity = (
            <span className="block min-w-0 font-semibold break-words">
              {member.name}
              <span className="block text-[0.8125rem] font-normal text-ink-muted">
                {ROLE_LABEL[member.role]}
              </span>
            </span>
          );
          return (
            <li key={member.memberId} className="py-2">
              {family.isOwner ? (
                <DetailRow title={member.name} summary={identity}>
              <div className="flex flex-col items-start">
                <ActionButton
                  action={setFamilyRole.bind(null, member.memberId, member.role === "guardian" ? "member" : "guardian")}
                  question={
                    member.role === "guardian"
                      ? `Tornar ${member.name} Membro? A pessoa deixa de convidar e de cuidar do Modo Kids.`
                      : `Tornar ${member.name} Responsável? A pessoa passa a convidar membros, ver os perfis das crianças e aprovar missões.`
                  }
                  className={LINK}
                >
                  Tornar {member.name} {member.role === "guardian" ? "Membro" : "Responsável"}
                </ActionButton>
                <ActionButton
                  action={transferFamilyOwnership.bind(null, member.memberId)}
                  question={`Passar a posse da Família para ${member.name}? Você continua como Responsável, e só essa pessoa poderá desfazer.`}
                  className={LINK}
                >
                  Passar a posse para {member.name}
                </ActionButton>
                <ActionButton
                  action={removeFamilyMember.bind(null, member.memberId)}
                  question={`Tirar ${member.name} da Família? O que a pessoa compartilhou continua no espaço.`}
                  className={LINK}
                >
                  Remover {member.name}
                </ActionButton>
              </div>
                </DetailRow>
              ) : (
                identity
              )}
            </li>
          );
        })}
        {family.children.map((child) => (
          <li key={child.memberId} className="py-2 font-semibold break-words">
            {child.name}
            <span className="block text-[0.8125rem] font-normal text-ink-muted">Criança</span>
          </li>
        ))}
      </ul>
      {family.isGuardian && (
        <>
          <InviteBox supabase={supabase} spaceId={family.spaceId} role="member" label="Convidar membro" spaceName="na sua Família" />
          {family.isOwner && (
            <InviteBox supabase={supabase} spaceId={family.spaceId} role="guardian" label="Convidar responsável" spaceName="na sua Família" />
          )}
          <p className="text-[0.8125rem] text-ink-muted">
            Responsável convida membros e cuida do Modo Kids. Membro usa e edita o que é
            compartilhado. Contas a pagar e metas se compartilham em Dinheiro, uma a uma.
          </p>
          <Link href="/espacos/familia/kids" className="flex min-h-11 items-center justify-between font-semibold text-brand">
            <span>
              Modo Kids
              {awaiting > 0 && (
                <span className="ml-2 rounded-full bg-warning-soft px-3 py-1 text-[0.8125rem] text-warning">
                  {awaiting} aguardando aprovação
                </span>
              )}
            </span>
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
