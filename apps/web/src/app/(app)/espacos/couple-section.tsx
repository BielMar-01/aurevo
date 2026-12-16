import { Heading } from "@/components/ui";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { Avatar } from "@/components/avatar";
import type { Couple } from "@/lib/server/couple";
import { createCoupleSpace, leaveCouple, removeCoupleMember } from "./actions";
import { Settlement, Summaries } from "./couple-money";
import { InviteBox } from "./invite-box";
import { EnterCodeForm } from "./invite-parts";

function NoCouple() {
  return (
    <section className="card flex flex-col gap-4">
      <div>
        <Heading level={2}>Casal</Heading>
        <p className="mt-1 text-ink-muted">
          Um espaço para duas pessoas: listas, tarefas e o acerto das despesas. O que é seu continua
          só seu até você compartilhar.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionButton action={createCoupleSpace}>Criar espaço do Casal</ActionButton>
      </div>
      <p className="font-semibold">Recebeu um convite?</p>
      <EnterCodeForm />
    </section>
  );
}

export function CoupleSection({ supabase, couple }: { supabase: SupabaseClient; couple: Couple | null }) {
  if (!couple) return <NoCouple />;
  const partner = couple.partner?.name;

  return (
    <>
      <section className="card flex flex-col gap-4">
        <div className="flex items-center gap-3">
          {couple.partner && (
            <span className="flex shrink-0 -space-x-3" aria-hidden>
              <Avatar className="size-12" />
              <Avatar className="size-12" userId={couple.partner.userId} />
            </span>
          )}
          <div className="min-w-0">
            <Heading level={2}>Casal</Heading>
            <p className="text-ink-muted">
              {partner ? `Você e ${partner}` : "Falta a outra pessoa entrar."}
            </p>
          </div>
        </div>
        {!partner &&
          (couple.isOwner ? (
            <InviteBox
              supabase={supabase}
              spaceId={couple.spaceId}
              role="member"
              label="Gerar convite"
              spaceName="no seu Casal"
            />
          ) : (
            <p className="text-ink-muted">Só quem é dono do espaço pode convidar.</p>
          ))}
        {/* Navegação completa: as listas funcionam sem internet. */}
        <a href="/listas#casal" className="flex min-h-11 items-center justify-between font-semibold text-brand">
          Listas do casal
          <ChevronRight aria-hidden className="size-5" />
        </a>
        <Link href="/espacos/casal" className="flex min-h-11 items-center justify-between font-semibold text-brand">
          Dias do casal (histórico)
          <ChevronRight aria-hidden className="size-5" />
        </Link>
        <p className="text-[0.8125rem] text-ink-muted">
          Para compartilhar uma tarefa ou um hábito, escolha “Casal” ao criar ou em Editar. Contas a
          pagar e metas se compartilham em Dinheiro, uma a uma. Saldos e lançamentos continuam
          privados.
        </p>
      </section>
      {partner && <Settlement supabase={supabase} couple={couple} />}
      {partner && <Summaries supabase={supabase} couple={couple} />}
      <div className="flex flex-wrap gap-2">
        <ActionButton
          action={leaveCouple.bind(null, couple.spaceId)}
          question={
            partner
              ? `Sair do Casal? O que você compartilhou continua no espaço para ${partner}, e o acerto deixa de aparecer.`
              : "Sair do Casal? Como não há mais ninguém, o espaço e o que está nele serão apagados."
          }
          className="button-ghost"
        >
          Sair do Casal
        </ActionButton>
        {partner && couple.isOwner && (
          <ActionButton
            action={removeCoupleMember.bind(null, couple.spaceId)}
            question={`Remover ${partner} do Casal? O que foi compartilhado continua no espaço, e o acerto deixa de aparecer.`}
            className="button-ghost"
          >
            Remover {partner}
          </ActionButton>
        )}
      </div>
    </>
  );
}
