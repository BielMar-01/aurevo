import {
  cleanJournal,
  dueAtFromDay,
  isFixedList,
  PRICED_LISTS,
  targetOf,
  todayInSaoPaulo,
  type Operation,
  type SharedSpace,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSharedSpaces } from "./couple";
import { HABIT_PHOTO_BUCKET, removeFolder } from "./photos";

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

/** Para as funções do banco que devolvem false quando o alvo não existe para a pessoa. */
function answered(result: { data: unknown; error: { code: string } | null }): Outcome {
  if (result.error) return outcome(result.error);
  return result.data ? "applied" : "rejected";
}

/** Para alterações diretas: nenhuma linha alterada quer dizer que a RLS não deixou. */
function changed(result: { data: unknown[] | null; error: { code: string } | null }): Outcome {
  if (result.error) return outcome(result.error);
  return result.data?.length ? "applied" : "rejected";
}

type Create = Extract<Operation, { type: "create" }>;
type Edit = Extract<Operation, { type: "edit" }>;

/** Campos de `data` que a pessoa escolhe, por tipo de item. */
const EDITABLE = {
  task: ["time", "repeat", "repeat_day", "every", "weekdays", "until", "assignee", "rotation", "period", "area", "tags", "steps"],
  habit: ["weekdays", "times_per_week", "tracker", "period", "area", "reminder", "pause"],
  list_item: ["quantity"],
} as const;

const withoutEmpty = (data: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));

const dayOfMonth = (dueAt: string) => Number(todayInSaoPaulo(new Date(dueAt)).slice(8));

function chosenData(op: Create | Edit, anchorDay?: number) {
  if (op.kind === "habit") {
    return withoutEmpty({
      weekdays: op.habitDays,
      times_per_week: op.timesPerWeek,
      tracker: op.tracker && withoutEmpty(op.tracker),
      period: op.period,
      area: op.area,
      reminder: op.reminder,
      pause: op.pause,
    });
  }
  if (op.kind === "list_item") return withoutEmpty({ quantity: op.quantity });
  const monthly = op.repeat === "monthly" && op.dueAt;
  return withoutEmpty({
    time: op.time,
    repeat: op.repeat,
    repeat_day: monthly ? (anchorDay ?? dayOfMonth(op.dueAt!)) : undefined,
    every: op.every,
    weekdays: op.weekdays,
    until: op.until,
    assignee: op.assignee,
    rotation: op.rotation,
    period: op.period,
    area: op.area,
    // Vazio é o mesmo que sem nada: o campo nem chega a ser guardado.
    tags: op.tags?.length ? op.tags : undefined,
    steps: op.steps?.length ? op.steps : undefined,
  });
}

/** O espaço onde algo novo nasce. null: a pessoa não tem esse espaço. */
async function spaceFor(
  supabase: SupabaseClient,
  userId: string,
  personalSpaceId: string,
  target: SharedSpace | null,
): Promise<string | null | "retry"> {
  if (!target) return personalSpaceId;
  const spaces = await loadSharedSpaces(supabase, userId).catch(() => undefined);
  if (spaces === undefined) return "retry";
  return spaces[target]?.spaceId ?? null;
}

async function editItem(supabase: SupabaseClient, op: Edit): Promise<Outcome> {
  const current = await supabase
    .from("items")
    .select("data, due_at")
    // A RLS decide: o próprio item ou o que foi compartilhado (RN-034).
    .eq("id", op.itemId)
    .eq("kind", op.kind)
    .is("deleted_at", null)
    .maybeSingle();
  if (current.error) return outcome(current.error);
  if (!current.data) return "rejected";

  const { data, due_at: dueBefore } = current.data;
  const keep = Object.fromEntries(
    Object.entries(data as Record<string, unknown>).filter(
      ([key]) => !(EDITABLE[op.kind] as readonly string[]).includes(key),
    ),
  );
  // Sem mudar a data, o dia combinado continua: 31 não vira 28 depois de fevereiro.
  const sameDay =
    op.dueAt && dueBefore && Date.parse(op.dueAt) === Date.parse(dueBefore)
      ? (data.repeat_day as number | undefined)
      : undefined;

  return changed(
    await supabase
      .from("items")
      .update({
        title: op.title,
        data: { ...keep, ...chosenData(op, sameDay) },
        ...(op.kind === "task" ? { due_at: op.dueAt ?? null } : {}),
      })
      .eq("id", op.itemId)
      .select("id"),
  );
}

export async function applyOperation(
  supabase: SupabaseClient,
  userId: string,
  personalSpaceId: string,
  op: Operation,
): Promise<Outcome> {
  switch (op.type) {
    case "create": {
      // Subtarefa: nasce onde a tarefa mãe está, com a mesma visibilidade. Só quem criou a mãe cria subtarefas.
      if (op.parentId) {
        const parent = await supabase
          .from("items")
          .select("space_id, visibility, owner_id")
          .eq("id", op.parentId)
          .eq("kind", "task")
          .is("deleted_at", null)
          .maybeSingle();
        if (parent.error) return outcome(parent.error);
        if (!parent.data || parent.data.owner_id !== userId) return "rejected";
        const { error } = await supabase.from("items").insert({
          id: op.itemId,
          space_id: parent.data.space_id,
          owner_id: userId,
          kind: "task",
          visibility: parent.data.visibility,
          title: op.title,
          due_at: op.dueAt,
          data: chosenData(op),
          parent_task_id: op.parentId,
          created_at: op.createdAt,
          client_op_id: op.id,
        });
        return outcome(error);
      }
      // RN-031: só nasce compartilhado o que a pessoa pediu.
      const target = targetOf(op);
      const spaceId = await spaceFor(supabase, userId, personalSpaceId, target);
      // Sem o espaço, não vira privado em silêncio: a pessoa é avisada.
      if (spaceId === "retry" || !spaceId) return spaceId ? "retry" : "rejected";
      const data = {
        ...(op.kind === "list_item" ? { list: op.list, price_cents: op.priceCents ?? null } : {}),
        ...chosenData(op),
        ...(op.art ? { image: `art:${op.art}` } : {}),
      };
      const { error } = await supabase.from("items").insert({
        id: op.itemId,
        space_id: spaceId,
        owner_id: userId,
        kind: op.kind,
        visibility: target ? "shared" : "private",
        title: op.title,
        due_at: op.dueAt,
        data,
        created_at: op.createdAt,
        client_op_id: op.id,
      });
      return outcome(error);
    }
    case "edit":
      return editItem(supabase, op);
    case "setDone":
      // No banco, concluir uma repetida e criar a próxima acontecem juntos.
      return answered(
        await supabase.rpc("set_item_done", {
          p_item: op.itemId,
          p_done_at: op.doneAt,
          p_next_id: op.nextId ?? null,
        }),
      );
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
      if (!current.data) return "rejected";
      const list = current.data.data.list as string;
      if (isFixedList(list)) {
        if (!PRICED_LISTS.includes(list)) return "rejected";
      } else {
        const custom = await supabase.from("lists").select("priced").eq("id", list).maybeSingle();
        if (custom.error) return outcome(custom.error);
        if (!custom.data?.priced) return "rejected";
      }
      return changed(
        await supabase
          .from("items")
          .update({ data: { ...current.data.data, price_cents: op.priceCents } })
          .eq("id", op.itemId)
          .select("id"),
      );
    }
    case "setShared":
      return answered(
        await supabase.rpc("move_item_to", { p_item: op.itemId, p_to: targetOf(op) ?? "personal" }),
      );
    case "delete":
      return changed(
        await supabase
          .from("items")
          .update({ deleted_at: op.deletedAt })
          .eq("id", op.itemId)
          .in("kind", ["task", "habit", "list_item"])
          .select("id"),
      );
    case "restore":
      // Quem pode excluir pode desfazer: a mesma regra do banco vale para os dois.
      return changed(
        await supabase
          .from("items")
          .update({ deleted_at: null })
          .eq("id", op.itemId)
          .in("kind", ["task", "habit", "list_item"])
          .select("id"),
      );
    case "setDue": {
      const current = await supabase
        .from("items")
        .select("data")
        .eq("id", op.itemId)
        .eq("kind", "task")
        .is("done_at", null)
        .is("deleted_at", null)
        .maybeSingle();
      if (current.error) return outcome(current.error);
      const dueAt = current.data && dueAtFromDay(op.day, current.data.data.time as string | undefined);
      if (!dueAt) return "rejected";
      return changed(
        await supabase.from("items").update({ due_at: dueAt }).eq("id", op.itemId).select("id"),
      );
    }
    case "setCheck": {
      if (op.day > todayInSaoPaulo()) return "rejected";
      // Com quantidade, o banco troca a do dia; reenviar dá o mesmo resultado.
      if (op.checked && op.amount !== undefined) {
        return answered(
          await supabase.rpc("set_habit_amount", {
            p_item: op.itemId,
            p_day: op.day,
            p_amount: op.amount,
            p_note: op.note ?? null,
          }),
        );
      }
      const { error } = op.checked
        ? await supabase
            .from("habit_checks")
            .insert({ item_id: op.itemId, day: op.day, user_id: userId })
        : await supabase
            .from("habit_checks")
            .delete()
            .eq("item_id", op.itemId)
            .eq("day", op.day)
            .eq("user_id", userId);
      return outcome(error);
    }
    case "setDevotional": {
      if (op.day > todayInSaoPaulo()) return "rejected";
      // Reenviar não duplica: o dia é a chave. A RLS recusa se o devocional estiver desligado.
      const { error } = op.done
        ? await supabase.from("devotional_days").insert({ user_id: userId, day: op.day })
        : await supabase.from("devotional_days").delete().eq("user_id", userId).eq("day", op.day);
      return outcome(error);
    }
    case "saveJournal": {
      if (op.day > todayInSaoPaulo()) return "rejected";
      const body = cleanJournal(op.body);
      // Reenviar não duplica: tipo e dia são a chave. Texto vazio apaga o dia. A RLS recusa a reflexão
      // do devocional se ele estiver desligado.
      const { error } = body
        ? await supabase
            .from("journal_entries")
            .upsert({ user_id: userId, day: op.day, kind: op.kind, body }, { onConflict: "user_id,day,kind" })
        : await supabase.from("journal_entries").delete().eq("user_id", userId).eq("day", op.day).eq("kind", op.kind);
      return outcome(error);
    }
    case "setCoupleDay": {
      if (op.day > todayInSaoPaulo()) return "rejected";
      // O espaço é o do Casal de quem pede: a RLS recusa qualquer outro. O dia e a parte são a chave.
      const { error } = op.done
        ? await supabase
            .from("couple_day_marks")
            .insert({ space_id: op.itemId, user_id: userId, day: op.day, part: op.part })
        : await supabase
            .from("couple_day_marks")
            .delete()
            .eq("space_id", op.itemId)
            .eq("user_id", userId)
            .eq("day", op.day)
            .eq("part", op.part);
      return outcome(error);
    }
    case "setCoupleAnswer": {
      if (op.day > todayInSaoPaulo()) return "rejected";
      // O banco confere o Casal, a janela de dias e o tamanho; nula ou vazia apaga. Reenviar dá o mesmo resultado.
      const { error } = await supabase.rpc("set_couple_answer", { p_space: op.itemId, p_day: op.day, p_answer: op.answer });
      return outcome(error);
    }
    case "setStep":
      return answered(
        await supabase.rpc("set_task_step", { p_item: op.itemId, p_step: op.stepId, p_done: op.done }),
      );
    case "setImage": {
      const result = answered(
        await supabase.rpc("set_item_image", {
          p_item: op.itemId,
          p_image: op.art ? `art:${op.art}` : null,
        }),
      );
      // Trocada por uma ilustração ou retirada, a foto não fica guardada. Só alcança a pasta
      // de quem pediu; se falhar, sai quando a conta for excluída.
      if (result === "applied") {
        await removeFolder(supabase, HABIT_PHOTO_BUCKET, `${userId}/${op.itemId}`).catch(() => {});
      }
      return result;
    }
    case "createList": {
      const spaceId = await spaceFor(supabase, userId, personalSpaceId, op.to ?? null);
      if (spaceId === "retry" || !spaceId) return spaceId ? "retry" : "rejected";
      const { error } = await supabase.from("lists").insert({
        id: op.itemId,
        space_id: spaceId,
        owner_id: userId,
        name: op.name,
        priced: op.priced,
        recipe: Boolean(op.recipe),
        created_at: op.createdAt,
      });
      return outcome(error);
    }
    case "renameList":
      return changed(
        await supabase.from("lists").update({ name: op.name }).eq("id", op.itemId).select("id"),
      );
    case "setListRecipe":
      // Desligar apaga os passos no mesmo comando: a restrição do banco só aceita passos em receita.
      return changed(
        await supabase
          .from("lists")
          .update({ recipe: op.recipe, ...(op.recipe ? {} : { steps: [] }) })
          .eq("id", op.itemId)
          .select("id"),
      );
    case "setListSteps":
      // Só numa receita: a restrição do banco recusa passos numa lista comum.
      return changed(
        await supabase.from("lists").update({ steps: op.steps }).eq("id", op.itemId).select("id"),
      );
    case "setListIcon":
      return changed(
        await supabase.from("lists").update({ icon: op.art }).eq("id", op.itemId).select("id"),
      );
    case "setListShared":
      return answered(
        await supabase.rpc("move_list", { p_list: op.itemId, p_to: op.to ?? "personal" }),
      );
    case "deleteList":
      return answered(
        await supabase.rpc("delete_list", { p_list: op.itemId, p_at: op.deletedAt }),
      );
    case "logWorkout": {
      // O id vem do aparelho: um reenvio bate na linha já gravada.
      const { error } = await supabase.from("workout_logs").insert({
        id: op.itemId,
        owner_id: userId,
        plan_id: op.log.planId,
        name: op.log.name,
        started_at: op.log.startedAt,
        finished_at: op.log.finishedAt,
        seconds: op.log.seconds,
        exercises: op.log.exercises,
        timer: op.log.timer ?? null,
      });
      return outcome(error);
    }
    case "editWorkout":
      // Só o dono, e só de um treino de séries: a função devolve falso se o treino não é dele, não
      // existe mais ou é por tempo. Reenviar a mesma lista dá o mesmo resultado.
      return answered(await supabase.rpc("edit_workout_log", { p_id: op.itemId, p_exercises: op.exercises }));
    case "deleteWorkout": {
      // Apagar o que já foi apagado não é erro. A RLS só alcança os da própria pessoa.
      const { error } = await supabase.from("workout_logs").delete().eq("id", op.itemId);
      return outcome(error);
    }
  }
}
