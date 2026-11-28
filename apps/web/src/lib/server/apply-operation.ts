import { PRICED_LISTS, targetOf, todayInSaoPaulo, type Operation } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSharedSpaces } from "./couple";

/**
 * applied: gravada (agora ou num envio anterior).
 * rejected: nunca vai ser aceita. retry: falha passageira, fica na fila.
 */
export type Outcome = "applied" | "rejected" | "retry";

/** Linha repetida: a operação já tinha sido gravada. */
const DUPLICATE = "23505";
/** Erros do Postgres que reenviar não resolve: dados, referência, permissão e regras. */
const PERMANENT = /^(22|23|42501|P0001)/;

function outcome(error: { code: string } | null): Outcome {
  if (!error || error.code === DUPLICATE) return "applied";
  return PERMANENT.test(error.code) ? "rejected" : "retry";
}

type Create = Extract<Operation, { type: "create" }>;

function itemData(op: Create) {
  if (op.kind === "list_item") return { list: op.list, price_cents: op.priceCents ?? null };
  if (!op.repeat || !op.dueAt) return {};
  return op.repeat === "monthly"
    ? { repeat: op.repeat, repeat_day: Number(todayInSaoPaulo(new Date(op.dueAt)).slice(8)) }
    : { repeat: op.repeat };
}

export async function applyOperation(
  supabase: SupabaseClient,
  userId: string,
  personalSpaceId: string,
  op: Operation,
): Promise<Outcome> {
  switch (op.type) {
    case "create": {
      // RN-031: só nasce compartilhado o que a pessoa pediu.
      let spaceId = personalSpaceId;
      const target = targetOf(op);
      if (target) {
        const spaces = await loadSharedSpaces(supabase, userId).catch(() => undefined);
        if (spaces === undefined) return "retry";
        const space = spaces[target];
        // Sem o espaço, não vira privado em silêncio: a pessoa é avisada.
        if (!space) return "rejected";
        spaceId = space.spaceId;
      }
      const { error } = await supabase.from("items").insert({
        id: op.itemId,
        space_id: spaceId,
        owner_id: userId,
        kind: op.kind,
        visibility: target ? "shared" : "private",
        title: op.title,
        due_at: op.dueAt,
        data: itemData(op),
        created_at: op.createdAt,
        client_op_id: op.id,
      });
      return outcome(error);
    }
    case "setDone": {
      // No banco, concluir uma repetida e criar a próxima acontecem juntos.
      const { data, error } = await supabase.rpc("set_item_done", {
        p_item: op.itemId,
        p_done_at: op.doneAt,
        p_next_id: op.nextId ?? null,
      });
      if (error) return outcome(error);
      return data ? "applied" : "rejected";
    }
    case "setPrice": {
      const current = await supabase
        .from("items")
        .select("data")
        .eq("id", op.itemId)
        // A RLS decide: o próprio item ou o que foi compartilhado.
        .eq("kind", "list_item")
        .is("deleted_at", null)
        .maybeSingle();
      if (current.error) return outcome(current.error);
      if (!current.data || !PRICED_LISTS.includes(current.data.data.list)) return "rejected";
      const { data, error } = await supabase
        .from("items")
        .update({ data: { ...current.data.data, price_cents: op.priceCents } })
        .eq("id", op.itemId)
        .select("id");
      if (error) return outcome(error);
      return data.length > 0 ? "applied" : "rejected";
    }
    case "setShared": {
      const { data, error } = await supabase.rpc("move_item_to", {
        p_item: op.itemId,
        p_to: targetOf(op) ?? "personal",
      });
      if (error) return outcome(error);
      return data ? "applied" : "rejected";
    }
    case "delete": {
      const { data, error } = await supabase
        .from("items")
        .update({ deleted_at: op.deletedAt })
        .eq("id", op.itemId)
        .in("kind", ["task", "habit", "list_item"])
        .select("id");
      if (error) return outcome(error);
      // Sem linha alterada: o item não existe ou não é desta pessoa.
      return data.length > 0 ? "applied" : "rejected";
    }
    case "setCheck": {
      if (op.day > todayInSaoPaulo()) return "rejected";
      const { error } = op.checked
        ? await supabase
            .from("habit_checks")
            .insert({ item_id: op.itemId, day: op.day, user_id: userId })
        : await supabase.from("habit_checks").delete().eq("item_id", op.itemId).eq("day", op.day);
      return outcome(error);
    }
  }
}
