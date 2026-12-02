import { formatBRL, startOfMonth, todayInSaoPaulo } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { ModalButton } from "@/components/modal";
import { CheckField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import type { Couple } from "@/lib/server/couple";
import { activeAccounts, loadAccounts, loadCategories } from "@/lib/server/money";
import { recordSettlement, saveSummaries, settleCouple, undoSettlement } from "./actions";
import { SplitForm } from "./split-form";

export const monthName = (day: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );

interface Balance {
  month: string;
  my_cents: number;
  partner_cents: number;
  pending_cents: number;
}
interface Expense {
  id: string;
  mine: boolean;
  amount_cents: number;
  occurred_on: string;
  category: string | null;
  description: string | null;
  my_part_cents: number;
}
interface Settled {
  id: string;
  month: string;
  amount_cents: number;
  i_receive: boolean;
  my_payment: boolean;
  partner_payment: boolean;
}

const percent = (bp: number) => `${(bp / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export async function Settlement({ supabase, couple }: { supabase: SupabaseClient; couple: Couple }) {
  const partner = couple.partner!.name;
  const space = { p_space: couple.spaceId };
  const [balances, expenses, settlements, info, accounts] = await Promise.all([
    supabase.rpc("couple_balances", space),
    supabase.rpc("couple_expenses", space),
    supabase.rpc("couple_settlement_list", space),
    supabase.rpc("couple_split_info", space),
    loadAccounts(supabase, couple.myUserId),
  ]);
  // Um acerto pela metade enganaria: melhor mostrar erro.
  if (balances.error || expenses.error || settlements.error || info.error) {
    throw new Error("settlement_unavailable");
  }

  const months = balances.data as Balance[];
  const list = expenses.data as Expense[];
  const done = settlements.data as Settled[];
  const split = (info.data as {
    mode: "equal" | "percent" | "income";
    my_bp: number;
    my_income_consent: boolean;
    partner_income_consent: boolean;
  }[])[0]!;
  const wallets = activeAccounts(accounts)
    .filter((a) => a.kind !== "credit_card")
    .map((a) => ({ value: a.id, label: a.name }));
  const rule =
    split.mode === "equal"
      ? "Metade para cada um."
      : `Sua parte nas despesas do casal: ${percent(split.my_bp)}${split.mode === "income" ? ", proporcional à renda" : ""}.`;

  return (
    <section className="card">
      <h2 className="font-display text-2xl font-semibold">Acerto do casal</h2>
      {months.length === 0 && (
        <p className="mt-2 text-ink-muted">
          Nenhuma despesa do casal ainda. Em Lançar, marque “Despesa do casal”.
        </p>
      )}
      {months.length > 0 && months.every((m) => Number(m.pending_cents) === 0) && (
        <p className="mt-2 font-semibold">Está tudo em dia.</p>
      )}
      <ul className="divide-y divide-line">
        {/* O mês atual e os que têm algo a acertar; os outros ficam logo abaixo. */}
        {months.filter((m, i) => i === 0 || Number(m.pending_cents) !== 0).map((m) => {
          const pending = Number(m.pending_cents);
          const amount = formatBRL(Math.abs(pending));
          // Em minúscula para continuar a frase; sozinha, ganha a maiúscula.
          const sentence =
            pending > 0
              ? `${partner} transfere ${amount} para você.`
              : `você transfere ${amount} para ${partner}.`;
          const alone = sentence.charAt(0).toUpperCase() + sentence.slice(1);
          const ofMonth = list.filter((e) => e.occurred_on.slice(0, 7) === m.month.slice(0, 7));
          return (
            <li key={m.month} className="flex flex-wrap items-center gap-2 py-3">
              <div className="min-w-0 flex-1 basis-full">
                <p className="font-semibold first-letter:uppercase">{monthName(m.month)}</p>
                <p className="text-ink-muted">
                  Você pagou {formatBRL(Number(m.my_cents))} e {partner} pagou{" "}
                  {formatBRL(Number(m.partner_cents))}.
                </p>
                <p className="mt-1 font-semibold">
                  {pending === 0 ? "Nada a acertar." : `Para acertar, ${sentence}`}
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
              {ofMonth.length > 0 && (
                <details className="w-full">
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
                    Ver despesas do casal ({ofMonth.length})
                  </summary>
                  <ul className="divide-y divide-line">
                    {ofMonth.map((e) => (
                      <li key={e.id} className="flex items-center gap-2 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold break-words">{e.description || e.category}</p>
                          <p className="text-[0.8125rem] text-ink-muted">
                            {shortDay(e.occurred_on)} · {e.category} · pago por {e.mine ? "você" : partner} ·
                            sua parte {formatBRL(Number(e.my_part_cents))}
                          </p>
                        </div>
                        <p className="shrink-0 font-display font-semibold tabular-nums">
                          {formatBRL(Number(e.amount_cents))}
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>

      {months.some((m, i) => i > 0 && Number(m.pending_cents) === 0) && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
            Meses em dia ({months.filter((m, i) => i > 0 && Number(m.pending_cents) === 0).length})
          </summary>
          <ul className="divide-y divide-line">
            {months
              .filter((m, i) => i > 0 && Number(m.pending_cents) === 0)
              .map((m) => (
                <li key={m.month} className="py-2">
                  <p className="font-semibold first-letter:uppercase">{monthName(m.month)}</p>
                  <p className="text-[0.8125rem] text-ink-muted">
                    Você pagou {formatBRL(Number(m.my_cents))} e {partner} pagou{" "}
                    {formatBRL(Number(m.partner_cents))}.
                  </p>
                </li>
              ))}
          </ul>
        </details>
      )}

      {done.length > 0 && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
            Acertos feitos ({done.length})
          </summary>
          <ul className="divide-y divide-line">
            {done.map((s) => (
              <li key={s.id} className="py-3">
                <p className="font-semibold first-letter:uppercase">
                  {monthName(s.month)}: {formatBRL(Number(s.amount_cents))}{" "}
                  {s.i_receive ? `de ${partner} para você` : `de você para ${partner}`}
                </p>
                <p className="text-[0.8125rem] text-ink-muted">
                  {s.my_payment ? "Registrado na sua conta." : "Ainda não registrado na sua conta."}
                  {s.partner_payment && ` ${partner} já registrou na conta dessa pessoa.`}
                </p>
                {!s.my_payment && wallets.length > 0 && (
                  <ModalButton label="Registrar na minha conta" variant="ghost">
                    <ActionForm
                      action={recordSettlement}
                      submitLabel="Registrar"
                      successMessage="Acerto registrado na sua conta."
                      initialOperationId={randomUUID()}
                    >
                      <input type="hidden" name="settlement" value={s.id} />
                      <SelectField label={s.i_receive ? "Entrou em" : "Saiu de"} name="account" options={wallets} />
                    </ActionForm>
                  </ModalButton>
                )}
                <ActionButton
                  action={undoSettlement.bind(null, s.id)}
                  question="Desfazer este acerto? O valor volta a ficar em aberto. O seu registro na conta, se houver, também é desfeito."
                  className="mt-1 min-h-11 font-semibold text-ink-muted underline"
                >
                  Desfazer acerto
                </ActionButton>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="mt-2 text-[0.8125rem] text-ink-muted">
        {rule} Conta só o que foi lançado depois que vocês dois entraram.
      </p>
      <SplitForm
        spaceId={couple.spaceId}
        partner={partner}
        mode={split.mode}
        myPercent={Math.round(split.my_bp / 100)}
        myConsent={split.my_income_consent}
        partnerConsent={split.partner_income_consent}
      />
    </section>
  );
}

/** RN-033: cada pessoa escolhe quais totais do mês a outra vê. */
export async function Summaries({ supabase, couple }: { supabase: SupabaseClient; couple: Couple }) {
  const partner = couple.partner!.name;
  const month = startOfMonth(todayInSaoPaulo());
  const [summaries, shares, categories] = await Promise.all([
    supabase.rpc("couple_summaries", { p_space: couple.spaceId, p_month: month }),
    supabase
      .from("space_shares")
      .select("key")
      .eq("space_id", couple.spaceId)
      .eq("user_id", couple.myUserId)
      .eq("enabled", true)
      .like("key", "summary:%"),
    loadCategories(supabase, couple.myUserId),
  ]);
  if (summaries.error || shares.error) throw new Error("summaries_unavailable");

  const totals = summaries.data as { mine: boolean; category: string; cents: number }[];
  const chosen = new Set(shares.data.map((row) => row.key.slice("summary:".length)));
  // O que foi publicado e depois escondido das categorias continua podendo ser desmarcado.
  const options = [...new Set([...categories.expense, ...chosen])];
  const group = (mine: boolean) => totals.filter((t) => t.mine === mine);

  return (
    <section className="card">
      <h2 className="font-display text-2xl font-semibold">Só o resumo</h2>
      <p className="mt-1 text-ink-muted">
        O total do mês de uma categoria dos gastos pessoais, sem os lançamentos. Nada aparece sem a
        pessoa escolher.
      </p>
      {[false, true].map((mine) =>
        group(mine).length === 0 ? null : (
          <div key={String(mine)} className="mt-3">
            <h3 className="font-semibold">
              {mine ? `O que ${partner} vê dos seus gastos` : `O que ${partner} compartilhou`} em{" "}
              {monthName(month)}
            </h3>
            <ul className="divide-y divide-line">
              {group(mine).map((t) => (
                <li key={t.category} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0 break-words">{t.category}</span>
                  <span className="shrink-0 font-display font-semibold tabular-nums">
                    {formatBRL(Number(t.cents))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ),
      )}
      <details className="mt-2">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
          Escolher o que compartilhar ({chosen.size})
        </summary>
        <ActionForm key={[...chosen].join()} action={saveSummaries} submitLabel="Salvar escolhas" successMessage="Escolhas salvas.">
          <input type="hidden" name="space" value={couple.spaceId} />
          <fieldset>
            <legend className="text-[0.8125rem] text-ink-muted">
              {partner} vê só o total de cada categoria marcada, a partir do mês em que vocês se juntaram.
            </legend>
            <div className="flex flex-wrap gap-x-5">
              {options.map((category) => (
                <CheckField key={category} label={category} name="category" value={category} defaultChecked={chosen.has(category)} />
              ))}
            </div>
          </fieldset>
        </ActionForm>
      </details>
    </section>
  );
}
