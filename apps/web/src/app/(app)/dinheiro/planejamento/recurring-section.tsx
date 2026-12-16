import { detectRecurringSpend, formatBRL, shiftMonthKey, type SpendEntry } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { longDay } from "@/lib/format-day";
import { Section } from "../ui";

interface Row {
  occurred_on: string;
  amount_cents: number;
  description: string | null;
}

/**
 * Gastos que se repetem todo mês, achados no histórico (RN-222). Só leitura: mostra o quanto já está
 * comprometido e quando cada um deve sair de novo.
 */
export async function RecurringSection({ supabase, userId, today }: { supabase: SupabaseClient; userId: string; today: string }) {
  const first = `${shiftMonthKey(today.slice(0, 7), -7)}-01`;
  const { data, error } = await supabase
    .from("transactions")
    .select("occurred_on, amount_cents, description")
    .eq("owner_id", userId)
    .eq("kind", "expense")
    .is("deleted_at", null)
    .is("refund_of", null)
    .gte("occurred_on", first)
    .order("occurred_on", { ascending: false })
    .limit(3000);
  if (error) return null;

  const entries = (data as Row[]).map((row): SpendEntry => ({
    day: row.occurred_on,
    amountCents: Math.abs(Number(row.amount_cents)),
    description: row.description,
  }));
  const found = detectRecurringSpend(entries, today);
  if (found.length === 0) return null;
  const total = found.reduce((sum, item) => sum + item.amountCents, 0);

  return (
    <Section title="Gastos que se repetem">
      <p className="mt-1 text-ink-muted">
        Achados no seu histórico: o mesmo gasto, de valor parecido, em 3 meses seguidos ou mais. Já são{" "}
        <strong className="text-ink">{formatBRL(total)}</strong> por mês comprometidos.
      </p>
      <ul className="divide-y divide-line">
        {found.map((item) => (
          <li key={item.key} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block font-semibold break-words">{item.description}</span>
              <span className="block text-[0.8125rem] text-ink-muted">
                {item.months} meses seguidos · próximo por volta de {longDay(item.nextDay)}
              </span>
            </span>
            <span className="shrink-0 font-display font-semibold tabular-nums">{formatBRL(item.amountCents)}</span>
          </li>
        ))}
      </ul>
      <p className="text-[0.8125rem] text-ink-muted">É uma leitura do histórico: não cria contas nem lembretes.</p>
    </Section>
  );
}
