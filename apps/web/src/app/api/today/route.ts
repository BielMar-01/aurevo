import {
  addDaysTo,
  type ArtKey,
  groupCoupleAnswers,
  type CouplePart,
  type RecipeStep,
  firstNameOf,
  startOfDay,
  summarizeBought,
  todayInSaoPaulo,
  type SharedSpace,
  type Sharing,
  type TodayData,
  type Tracker,
} from "@aurevo/core";
import { apiSession, json } from "@/lib/server/api";
import { dataVersion, etagFor, jsonWithEtag, notModified } from "@/lib/server/version";
import { loadSharedSpaces } from "@/lib/server/couple";
import { fetchAll } from "@/lib/server/fetch-all";
import { loadWorkoutData } from "@/lib/server/workouts";

/** Janela de histórico lida para calcular a sequência dos hábitos. */
const HISTORY_DAYS = 400;

export async function GET(request: Request) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  // Se nada mudou desde a última vez, o aparelho já tem tudo: responde sem refazer as consultas.
  // A versão é lida antes dos dados, então os dados são pelo menos tão novos quanto ela.
  const version = await dataVersion(supabase);
  const etag = version === null ? null : etagFor("today", userId, version);
  const same = etag ? notModified(request, etag) : null;
  if (same) return same;

  const startedAt = performance.now();
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - HISTORY_DAYS);

  const [personal, shared, profile] = await Promise.all([
    supabase.from("spaces").select("id").eq("kind", "personal").eq("owner_id", userId).single(),
    loadSharedSpaces(supabase, userId).catch(() => undefined),
    supabase.from("profiles").select("default_share, display_name, hidden_today, workout_habit_id, welcomed_at, checklist_hidden, day_periods, devotional").eq("id", userId).single(),
  ]);
  if (personal.error || profile.error || shared === undefined) {
    return json({ error: "temporary" }, 503);
  }
  const { couple, family } = shared;
  // Tarefas e listas vêm do Pessoal, do Casal e da Família; a RLS esconde o que é só de outros.
  const spaces = [personal.data.id, couple?.spaceId, family?.spaceId].filter(Boolean) as string[];

  // Os dias do devocional, só para quem ligou (as últimas ofensivas cabem em um ano e pouco).
  const devotionalRows = profile.data.devotional
    ? await supabase
        .from("devotional_days")
        .select("day")
        .eq("user_id", userId)
        .gte("day", addDaysTo(todayInSaoPaulo(), -400))
        .order("day")
    : null;
  const devotionalDays = (devotionalRows?.data ?? []).map((row) => String(row.day));

  // Diário e reflexões dos últimos dias vão junto, para abrir as telas sem internet (RN-216).
  const journalRows = await supabase
    .from("journal_entries")
    .select("kind, day, body, updated_at")
    .eq("user_id", userId)
    .gte("day", addDaysTo(todayInSaoPaulo(), -60))
    .order("day", { ascending: false })
    .limit(200);
  const journal = (journalRows.data ?? []).map((row) => ({
    kind: row.kind as "diary" | "devotional",
    day: String(row.day),
    body: String(row.body),
    updatedAt: String(row.updated_at),
  }));

  // Dia do casal: o que cada um marcou nos últimos dias. Só para quem está num espaço de Casal.
  const coupleMarks = couple
    ? await supabase
        .from("couple_day_marks")
        .select("user_id, day, part")
        .eq("space_id", couple.spaceId)
        .gte("day", addDaysTo(todayInSaoPaulo(), -7))
    : null;
  // As respostas escritas: o banco só entrega a do outro a quem já escreveu a sua (RN-213).
  const coupleAnswers = couple
    ? await supabase
        .from("couple_day_answers")
        .select("user_id, day, answer")
        .eq("space_id", couple.spaceId)
        .gte("day", addDaysTo(todayInSaoPaulo(), -7))
    : null;
  const coupleDay = couple
    ? {
        spaceId: couple.spaceId,
        mine: (coupleMarks?.data ?? []).filter((row) => row.user_id === userId).map((row) => ({ day: String(row.day), part: row.part as CouplePart })),
        partner: (coupleMarks?.data ?? []).filter((row) => row.user_id !== userId).map((row) => ({ day: String(row.day), part: row.part as CouplePart })),
        answers: groupCoupleAnswers(
          (coupleAnswers?.data ?? []).map((row) => ({ user_id: row.user_id, day: String(row.day), answer: row.answer })),
          userId,
        ),
      }
    : null;

  // Só um aviso (RN-110): se não der para contar, o resto da tela continua valendo.
  const awaiting = family?.isGuardian ? await supabase.rpc("kids_awaiting") : null;

  // Tudo o que não depende de outra resposta sai junto: treinos e a contagem de contas também.
  const [tasks, habits, listItems, lists, bought, workouts, accounts] = await Promise.all([
    supabase
      .from("items")
      .select("id, title, due_at, done_at, created_at, data, previous_task_id, parent_task_id, space_id, owner_id")
      .eq("kind", "task")
      .in("space_id", spaces)
      .is("deleted_at", null)
      // As concluídas nos últimos 7 dias servem ao resumo; as telas do dia mostram só as de hoje.
      .or(`done_at.is.null,done_at.gte.${startOfDay(addDaysTo(todayInSaoPaulo(), -6))}`)
      .order("created_at")
      .limit(1000),
    supabase
      .from("items")
      .select("id, title, created_at, data, space_id, owner_id")
      .eq("kind", "habit")
      .in("space_id", spaces)
      .is("deleted_at", null)
      .order("created_at")
      .limit(100),
    // Marcados continuam na lista até a pessoa limpar.
    supabase
      .from("items")
      .select("id, title, done_at, created_at, data, space_id, owner_id")
      .eq("kind", "list_item")
      .in("space_id", spaces)
      .is("deleted_at", null)
      .order("created_at")
      .limit(500),
    supabase
      .from("lists")
      .select("id, name, priced, icon, recipe, steps, created_at, space_id, owner_id")
      .in("space_id", spaces)
      .is("deleted_at", null)
      .order("created_at")
      .limit(100),
    // O que já foi comprado, inclusive o que saiu da lista, para sugerir de novo.
    supabase
      .from("items")
      .select("title, done_at, data, space_id")
      .eq("kind", "list_item")
      .in("space_id", spaces)
      .not("done_at", "is", null)
      .order("done_at", { ascending: false })
      .limit(1000),
    loadWorkoutData(supabase, userId, shared).catch(() => null),
    // Só para saber se a pessoa já tem conta no Dinheiro (primeiros passos).
    supabase.from("accounts").select("id", { count: "exact", head: true }).eq("owner_id", userId),
  ]);
  if (tasks.error || habits.error || listItems.error || lists.error || bought.error || !workouts || accounts.error) {
    return json({ error: "temporary" }, 503);
  }

  // Os dias marcados vêm à parte e por inteiro: um pedaço faltando daria um total errado.
  // Volta até o começo da meta mais antiga.
  const since = habits.data
    .map((row) => (row.data.tracker as Tracker | undefined)?.start)
    .reduce<string>((first, day) => (day && day < first ? day : first), todayInSaoPaulo(start));
  type Check = { item_id: string; day: string; user_id: string; amount: number };
  type Note = { item_id: string; day: string; note: string };
  const [checks, notes] = habits.data.length
    ? await Promise.all([
        fetchAll<Check>((from, to) =>
          supabase
            .from("habit_checks")
            .select("item_id, day, user_id, amount")
            .in(
              "item_id",
              habits.data.map((row) => row.id),
            )
            .gte("day", since)
            .order("day")
            .order("item_id")
            .order("user_id")
            .range(from, to),
        ).catch(() => null),
        // As anotações são só da própria pessoa: o banco não entrega as de mais ninguém.
        fetchAll<Note>((from, to) =>
          supabase
            .from("habit_notes")
            .select("item_id, day, note")
            .gte("day", since)
            .order("day")
            .order("item_id")
            .range(from, to),
        ).catch(() => null),
      ])
    : [[] as Check[], [] as Note[]];
  if (!checks || !notes) return json({ error: "temporary" }, 503);
  const checksOf = new Map<string, Check[]>();
  for (const check of checks) {
    const known = checksOf.get(check.item_id);
    if (known) known.push(check);
    else checksOf.set(check.item_id, [check]);
  }

  const sharing = (
    row: { space_id: string; owner_id: string | null },
    kind: "task" | "list_item" | "list" | "habit",
  ): Sharing => {
    const key: SharedSpace | null =
      row.space_id === couple?.spaceId ? "couple" : row.space_id === family?.spaceId ? "family" : null;
    const space = key && shared[key];
    if (!space) return {};
    const mine = row.owner_id === userId;
    return {
      shared: true,
      space: key,
      author: mine
        ? null
        : (space.others.find((m) => m.userId === row.owner_id)?.name ?? "ex-membro"),
      // RN-034: tarefa, hábito e lista só saem por quem criou ou pelo Dono; item de lista, por qualquer um.
      canDelete: mine || space.isOwner || kind === "list_item",
    };
  };

  const spaceKey = (spaceId: string): SharedSpace | null =>
    spaceId === couple?.spaceId ? "couple" : spaceId === family?.spaceId ? "family" : null;

  // Quem pode ser responsável por uma tarefa em cada espaço.
  const people = (space: { others: { userId: string; name: string }[] }) => [
    { id: userId, name: "Você" },
    ...space.others.map((m) => ({ id: m.userId, name: m.name })),
  ];

  const data: TodayData = {
    awaitingMissions: Number(awaiting?.data ?? 0),
    couple: couple ? { partnerName: couple.partner?.name ?? null, people: people(couple) } : null,
    family: family ? { otherNames: family.others.map((m) => m.name), people: people(family) } : null,
    tasks: tasks.data.map((row) => ({
      id: row.id,
      title: row.title,
      dueAt: row.due_at,
      time: row.data.time ?? null,
      doneAt: row.done_at,
      createdAt: row.created_at,
      repeat: row.data.repeat ?? null,
      repeatDay: row.data.repeat_day ?? null,
      every: row.data.every ?? null,
      weekdays: row.data.weekdays ?? null,
      until: row.data.until ?? null,
      assignee: row.data.assignee ?? null,
      rotation: row.data.rotation ?? null,
      previousId: row.previous_task_id,
      parentId: row.parent_task_id ?? null,
      period: row.data.period ?? null,
      area: row.data.area ?? null,
      image: row.data.image ?? null,
      tags: row.data.tags ?? null,
      steps: row.data.steps ?? null,
      ...sharing(row, "task"),
    })),
    listItems: listItems.data.map((row) => ({
      id: row.id,
      list: row.data.list,
      title: row.title,
      quantity: row.data.quantity ?? null,
      priceCents: row.data.price_cents ?? null,
      image: row.data.image ?? null,
      doneAt: row.done_at,
      createdAt: row.created_at,
      ...sharing(row, "list_item"),
    })),
    bought: summarizeBought(
      bought.data.map((row) => ({
        list: row.data.list,
        space: spaceKey(row.space_id),
        title: row.title,
        quantity: row.data.quantity ?? null,
        priceCents: row.data.price_cents ?? null,
        image: row.data.image ?? null,
        doneAt: row.done_at!,
      })),
    ),
    lists: lists.data.map((row) => ({
      id: row.id,
      name: row.name,
      priced: row.priced,
      icon: (row.icon as ArtKey | null) ?? null,
      ...(row.recipe ? { recipe: true, steps: row.steps as RecipeStep[] } : {}),
      createdAt: row.created_at,
      ...sharing(row, "list"),
    })),
    habits: habits.data.map((row) => {
      const all = checksOf.get(row.id) ?? [];
      // A sequência é de cada pessoa: só os dias dela.
      const mine = all.filter((check) => check.user_id === userId);
      const space =
        row.space_id === couple?.spaceId ? couple : row.space_id === family?.spaceId ? family : null;
      const tracker = (row.data.tracker as Tracker | undefined) ?? null;
      return {
        id: row.id,
        title: row.title,
        createdAt: row.created_at,
        days: mine.map((check) => check.day),
        amounts: Object.fromEntries(mine.map((check) => [check.day, check.amount])),
        tracker,
        image: row.data.image ?? null,
        notes: Object.fromEntries(
          notes.filter((n) => n.item_id === row.id).map((n) => [n.day, n.note]),
        ),
        others: tracker && space ? otherTotals(all, tracker, space.others) : [],
        othersByDay: tracker && space ? otherDays(all, tracker) : {},
        doneToday: space
          ? space.others
              .filter((m) => all.some((c) => c.user_id === m.userId && c.day === todayInSaoPaulo()))
              .map((m) => m.name)
          : [],
        weekdays: row.data.weekdays ?? null,
        timesPerWeek: row.data.times_per_week ?? null,
        period: row.data.period ?? null,
        area: row.data.area ?? null,
        reminder: row.data.reminder ?? null,
        pause: row.data.pause ?? null,
        ...sharing(row, "habit"),
      };
    }),
    workouts: { ...workouts, habitId: profile.data.workout_habit_id },
    welcomed: profile.data.welcomed_at !== null,
    checklistHidden: profile.data.checklist_hidden,
    hasAccounts: (accounts.count ?? 0) > 0,
    defaultShare: profile.data.default_share,
    hiddenToday: profile.data.hidden_today,
    dayPeriods: profile.data.day_periods,
    ...(profile.data.devotional ? { devotional: true, devotionalDays } : {}),
    coupleDay,
    journal,
    firstName: firstNameOf(String(profile.data.display_name)),
  };

  /** O que as outras pessoas fizeram em cada dia do período, para o gráfico em conjunto. */
  function otherDays(all: Check[], tracker: Tracker) {
    const days: Record<string, number> = {};
    for (const check of all) {
      if (check.user_id === userId || check.day < tracker.start || check.day > tracker.end) continue;
      days[check.day] = (days[check.day] ?? 0) + check.amount;
    }
    return days;
  }

  /** Quanto cada outra pessoa fez no período. Quem saiu do espaço continua contando no total. */
  function otherTotals(
    all: Check[],
    tracker: Tracker,
    members: { userId: string; name: string }[],
  ) {
    const totals = new Map<string, number>(members.map((m) => [m.userId, 0]));
    for (const check of all) {
      if (check.user_id === userId || check.day < tracker.start || check.day > tracker.end) continue;
      totals.set(check.user_id, (totals.get(check.user_id) ?? 0) + check.amount);
    }
    return [...totals].map(([id, total]) => ({
      name: members.find((m) => m.userId === id)?.name ?? "ex-membro",
      total,
    }));
  }

  // Medição (B2/A4b): quanto custa refazer o Hoje quando a versão sobe. Sem dados da pessoa: só
  // tamanhos e tempos. Base para decidir se vale um sync incremental.
  const body = JSON.stringify({ userId, data });
  const ms = Math.round(performance.now() - startedAt);
  console.info(
    JSON.stringify({
      event: "today_payload",
      bytes: body.length,
      ms,
      tasks: data.tasks.length,
      habits: data.habits.length,
      checks: checks.length,
      listItems: data.listItems?.length ?? 0,
    }),
  );
  return jsonWithEtag(body, etag, `today;dur=${ms}`);
}
