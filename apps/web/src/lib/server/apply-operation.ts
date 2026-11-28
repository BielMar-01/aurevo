import { todayInSaoPaulo, type Operation } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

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

export async function applyOperation(
  supabase: SupabaseClient,
  userId: string,
  personalSpaceId: string,
  op: Operation,
): Promise<Outcome> {
  switch (op.type) {
    case "create": {
      // RN-031: o que nasce no espaço Pessoal é só da pessoa.
      const { error } = await supabase.from("items").insert({
        id: op.itemId,
        space_id: personalSpaceId,
        owner_id: userId,
        kind: op.kind,
        visibility: "private",
        title: op.title,
        due_at: op.dueAt,
        created_at: op.createdAt,
        client_op_id: op.id,
      });
      return outcome(error);
    }
    case "setDone":
    case "delete": {
      const change =
        op.type === "delete" ? { deleted_at: op.deletedAt } : { done_at: op.doneAt };
      const { data, error } = await supabase
        .from("items")
        .update(change)
        .eq("id", op.itemId)
        .in("kind", op.type === "delete" ? ["task", "habit"] : ["task"])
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
