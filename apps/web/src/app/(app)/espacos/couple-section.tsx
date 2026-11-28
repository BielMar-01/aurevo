import { formatBRL } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ChevronRight } from "lucide-react";
import { headers } from "next/headers";
import { ActionButton } from "@/components/action-button";
import { shortDay } from "@/lib/format-day";
import type { Couple } from "@/lib/server/couple";
import { cancelInvite, createCoupleSpace, createInvite, leaveCouple, settleCouple } from "./actions";
import { CopyButton, EnterCodeForm } from "./invite-parts";

const monthName = (day: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );

function NoCouple() {
  return (
    <section className="card flex flex-col gap-4">
      <div>
        <h2 className="font-display text-2xl font-bold">Casal</h2>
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

async function Invite({ supabase, couple }: { supabase: SupabaseClient; couple: Couple }) {
  const { data, error } = await supabase
    .from("invites")
    .select("id, code, expires_at")
    .eq("space_id", couple.spaceId)
    .is("used_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("invite_unavailable");

  if (!data) {
    return (
      <div className="flex flex-wrap gap-2">
        <ActionButton action={createInvite.bind(null, couple.spaceId)}>Gerar convite</ActionButton>
      </div>
    );
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const expires = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(data.expires_at));

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ink-muted">
        Envie só para a pessoa certa: quem usar o convite entra no seu Casal. Vale até {expires},
        serve uma vez e você pode cancelar quando quiser.
      </p>
      <p className="self-start rounded-md bg-surface-300 px-4 py-3 font-display text-2xl font-extrabold tracking-wider break-all select-all">
        {data.code}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={data.code} label="Copiar código" />
        <CopyButton text={`${protocol}://${host}/convite/${data.code}`} label="Copiar link" />
        <ActionButton
          action={cancelInvite.bind(null, data.id)}
          question="Cancelar este convite?"
          className="min-h-11 px-3 font-semibold text-ink-muted underline"
        >
          Cancelar convite
        </ActionButton>
      </div>
    </div>
  );
}

async function Settlement({ supabase, couple }: { supabase: SupabaseClient; couple: Couple }) {
  const partner = couple.partner!.name;
  const [balances, expenses] = await Promise.all([
    supabase.rpc("couple_balances", { p_space: couple.spaceId }),
    supabase.rpc("couple_expenses", { p_space: couple.spaceId }),
  ]);
  // Um acerto pela metade enganaria: melhor mostrar erro.
  if (balances.error || expenses.error) throw new Error("settlement_unavailable");

  const months = balances.data as {
    month: string;
    my_cents: number;
    partner_cents: number;
    pending_cents: number;
  }[];
  const list = expenses.data as {
    id: string;
    mine: boolean;
    amount_cents: number;
    occurred_on: string;
    category: string | null;
    description: string | null;
  }[];

  return (
    <section className="card">
      <h2 className="font-display text-2xl font-bold">Acerto do casal</h2>
      {months.length === 0 && (
        <p className="mt-2 text-ink-muted">
          Nenhuma despesa do casal ainda. Em Lançar, marque “Despesa do casal”.
        </p>
      )}
      <ul className="divide-y divide-line">
        {months.map((m) => {
          const pending = Number(m.pending_cents);
          const amount = formatBRL(Math.abs(pending));
          // Em minúscula para continuar a frase; sozinha, ganha a maiúscula.
          const sentence =
            pending > 0
              ? `${partner} transfere ${amount} para você.`
              : `você transfere ${amount} para ${partner}.`;
          const alone = sentence.charAt(0).toUpperCase() + sentence.slice(1);
          return (
            <li key={m.month} className="flex flex-wrap items-center gap-2 py-3">
              <div className="min-w-0 flex-1 basis-full">
                <p className="font-semibold first-letter:uppercase">{monthName(m.month)}</p>
                <p className="text-ink-muted">
                  Você pagou {formatBRL(Number(m.my_cents))} e {partner} pagou{" "}
                  {formatBRL(Number(m.partner_cents))}.
                </p>
                <p className="mt-1 font-semibold">
                  {pending === 0 ? "Nada a acertar." : `Para dividir igualmente, ${sentence}`}
                </p>
              </div>
              {pending !== 0 && (
                <ActionButton
                  action={settleCouple.bind(null, couple.spaceId, m.month, pending)}
                  question={`Marcar como acertado? ${alone} A Aurevo só registra: o pagamento é feito por fora.`}
                >
                  Marcar como acertado
                </ActionButton>
              )}
            </li>
          );
        })}
      </ul>
      {list.length > 0 && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
            Ver despesas do casal ({list.length})
          </summary>
          <ul className="divide-y divide-line">
            {list.map((e) => (
              <li key={e.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{e.description || e.category}</p>
                  <p className="text-[13px] text-ink-muted">
                    {shortDay(e.occurred_on)} · {e.category} · pago por {e.mine ? "você" : partner}
                  </p>
                </div>
                <p className="shrink-0 font-display font-bold tabular-nums">
                  {formatBRL(Number(e.amount_cents))}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-2 text-[13px] text-ink-muted">
        Metade para cada um. Conta só o que foi lançado depois que vocês dois entraram.
      </p>
    </section>
  );
}

export function CoupleSection({ supabase, couple }: { supabase: SupabaseClient; couple: Couple | null }) {
  if (!couple) return <NoCouple />;
  const partner = couple.partner?.name;

  return (
    <>
      <section className="card flex flex-col gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold">Casal</h2>
          <p className="text-ink-muted">
            {partner ? `Você e ${partner}` : "Falta a outra pessoa entrar."}
          </p>
        </div>
        {!partner &&
          (couple.isOwner ? (
            <Invite supabase={supabase} couple={couple} />
          ) : (
            <p className="text-ink-muted">Só quem é dono do espaço pode convidar.</p>
          ))}
        {/* Navegação completa: as listas funcionam sem internet. */}
        <a href="/listas#casal" className="flex min-h-11 items-center justify-between font-semibold text-brand">
          Listas do casal
          <ChevronRight aria-hidden className="size-5" />
        </a>
        <p className="text-[13px] text-ink-muted">
          Para compartilhar uma tarefa, escolha “Casal” ao criar ou use o botão de pessoas ao lado
          dela. Contas, saldos e lançamentos continuam privados.
        </p>
      </section>
      {partner && <Settlement supabase={supabase} couple={couple} />}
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
      </div>
    </>
  );
}
