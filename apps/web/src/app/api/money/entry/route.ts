import { todayInSaoPaulo } from "@aurevo/core";
import type { EntryOptions } from "@/lib/money-summary";
import { apiSession, json } from "@/lib/server/api";
import { loadCouple } from "@/lib/server/couple";
import {
  activeAccounts,
  loadAccounts,
  loadCategories,
  loadCategoryHints,
} from "@/lib/server/money";

/** O que o modal de lançamento precisa para abrir, de qualquer tela. */
export async function GET() {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  try {
    const [accounts, categories, couple, hints] = await Promise.all([
      loadAccounts(supabase, userId).then(activeAccounts),
      loadCategories(supabase, userId),
      loadCouple(supabase, userId),
      loadCategoryHints(supabase, userId),
    ]);
    const options: EntryOptions = {
      userId,
      today: todayInSaoPaulo(),
      accounts: accounts.map(({ id, name, kind }) => ({ id, name, card: kind === "credit_card" })),
      categories,
      hints,
      partnerName: couple?.partner?.name ?? null,
    };
    return json(options);
  } catch {
    return json({ error: "temporary" }, 503);
  }
}
