import { ACCOUNT_KINDS, csvAmount, toCsv, todayInSaoPaulo, type AccountKind } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json } from "@/lib/server/api";
import { fetchAll } from "@/lib/server/fetch-all";

/** Tabelas com dados da pessoa, com a coluna que diz de quem são e uma ordem estável. */
const TABLES = [
  { name: "items", owner: "owner_id", order: ["created_at", "id"] },
  { name: "habit_checks", owner: "user_id", order: ["item_id", "day"] },
  { name: "workout_plans", owner: "owner_id", order: ["created_at", "id"] },
  { name: "custom_exercises", owner: "owner_id", order: ["created_at", "id"] },
  { name: "workout_logs", owner: "owner_id", order: ["started_at", "id"] },
  { name: "workout_programs", owner: "owner_id", order: ["created_at", "id"] },
  { name: "body_measures", owner: "owner_id", order: ["day", "kind"] },
  { name: "health_logs", owner: "owner_id", order: ["day", "kind"] },
  { name: "list_links", owner: "owner_id", order: ["created_at", "id"] },
  { name: "calendar_feeds", owner: "owner_id", order: ["created_at", "id"] },
  { name: "life_goals", owner: "owner_id", order: ["created_at", "id"] },
  { name: "lists", owner: "owner_id", order: ["created_at", "id"] },
  { name: "accounts", owner: "owner_id", order: ["created_at", "id"] },
  { name: "transactions", owner: "owner_id", order: ["occurred_on", "id"] },
  { name: "receivables", owner: "owner_id", order: ["created_at", "id"] },
  { name: "transaction_history", owner: "owner_id", order: ["changed_at", "id"] },
  { name: "categories", owner: "owner_id", order: ["kind", "name"] },
  { name: "budgets", owner: "owner_id", order: ["category"] },
  { name: "goals", owner: "owner_id", order: ["created_at", "id"] },
  { name: "goal_contributions", owner: "owner_id", order: ["created_at", "id"] },
  { name: "goal_plans", owner: "user_id", order: ["goal_id"] },
  { name: "space_shares", owner: "user_id", order: ["space_id", "key"] },
  { name: "notification_settings", owner: "user_id", order: ["user_id"] },
  { name: "money_settings", owner: "user_id", order: ["user_id"] },
  { name: "month_closings", owner: "owner_id", order: ["month"] },
  { name: "inbox", owner: "user_id", order: ["created_at", "id"] },
  { name: "activity_days", owner: "user_id", order: ["day"] },
  { name: "habit_notes", owner: "user_id", order: ["item_id", "day"] },
  { name: "app_errors", owner: "user_id", order: ["at", "id"] },
  // As respostas escritas do Dia do casal: só as da própria pessoa (RN-213).
  { name: "couple_day_answers", owner: "user_id", order: ["day"] },
  // O que a própria pessoa fez no que é compartilhado.
  { name: "activity_log", owner: "actor_id", order: ["id"] },
] as const;

const table = (name: (typeof TABLES)[number]["name"]) => TABLES.find((t) => t.name === name)!;

type Row = Record<string, unknown>;
type Page = PromiseLike<{ data: Row[] | null; error: unknown }>;

function download(body: string, name: string, type: string) {
  return new Response(body, {
    headers: {
      "Content-Type": `${type}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}

/** RN-004: a pessoa leva os próprios dados. ?formato=csv traz só os lançamentos, para planilha. */
export async function GET(request: NextRequest) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;
  const day = todayInSaoPaulo();

  const read = (table: (typeof TABLES)[number]) =>
    fetchAll<Row>((from, to) => {
      let query = supabase.from(table.name).select("*").eq(table.owner, userId);
      for (const column of table.order) query = query.order(column);
      return query.range(from, to) as unknown as Page;
    });

  try {
    if (request.nextUrl.searchParams.get("formato") === "csv") {
      const [transactions, accounts] = await Promise.all([
        read(table("transactions")),
        read(table("accounts")),
      ]);
      const names = new Map(accounts.map((a) => [a.id, `${a.name} (${ACCOUNT_KINDS[a.kind as AccountKind]})`]));
      const rows = transactions
        .filter((t) => !t.deleted_at)
        .map((t) => [
          String(t.occurred_on),
          String(t.kind),
          csvAmount(Number(t.amount_cents)),
          (t.category as string | null) ?? "",
          (t.description as string | null) ?? "",
          names.get(t.account_id as string) ?? "",
          t.installment_count ? `${t.installment_no}/${t.installment_count}` : "",
        ]);
      return download(
        toCsv([["data", "tipo", "valor", "categoria", "descrição", "conta", "parcela"], ...rows]),
        `aurevo-lancamentos-${day}.csv`,
        "text/csv",
      );
    }

    const results = await Promise.all(TABLES.map(read));
    const [profile, spaces, settlements, goalItems] = await Promise.all([
      supabase.from("profiles").select("display_name, default_share, avatar_path, workout_habit_id, created_at").eq("id", userId).single(),
      supabase.from("space_members").select("space_id, display_name, role, joined_at, left_at").eq("user_id", userId),
      supabase.rpc("my_settlements"),
      // Sem coluna de dono: a RLS só devolve as ligações das metas da própria pessoa.
      supabase.from("life_goal_items").select("goal_id, item_id, created_at").order("goal_id").order("item_id").limit(2000),
    ]);
    if (profile.error || spaces.error || settlements.error || goalItems.error) throw new Error("data_unavailable");

    const data = {
      exported_at: new Date().toISOString(),
      note: "Valores em centavos.",
      profile: profile.data,
      spaces: spaces.data,
      couple_settlements: settlements.data,
      life_goal_items: goalItems.data,
      ...Object.fromEntries(TABLES.map((table, i) => [table.name, results[i]])),
    };
    return download(JSON.stringify(data, null, 2), `aurevo-dados-${day}.json`, "application/json");
  } catch {
    // Um arquivo pela metade pareceria completo: melhor falhar.
    return json({ error: "temporary" }, 503);
  }
}
