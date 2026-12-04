/**
 * Grupos: o que o resumo do grupo mostra. A função group_feed do banco entrega só o que cada
 * pessoa escolheu (hábitos marcados; nos treinos, dia, duração e número de séries). Aqui o
 * resumo é lido e calculado. Nada de carga, repetição ou ficha chega até este arquivo.
 */
import { z } from "zod";
import { habitStreak, trackerProgress, type Tracker } from "./habit";

export const GROUP_LIMITS = { members: 20, name: { min: 2, max: 40 }, sharedHabits: 20, groups: 10 } as const;

/** Quantos dias o quadrinho de cada hábito e de cada treino mostra. */
export const GROUP_STRIP_DAYS = 14;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const habitSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  weekdays: z.array(z.number().int().min(0).max(6)).nullish(),
  times_per_week: z.number().int().min(1).max(6).nullish(),
  tracker: z
    .object({
      target: z.number().positive(),
      unit: z.string().nullish(),
      start: day,
      end: day,
      mode: z.enum(["each", "joint"]),
    })
    .nullish(),
  /** Pausa do hábito (RN-140): nesses dias a sequência não quebra. */
  pause: z.object({ from: day, to: day }).nullish(),
  days: z.array(day),
  done: z.number().nullish(),
});

const workoutSchema = z.object({
  day,
  seconds: z.number().int().min(0),
  sets: z.number().int().min(0),
});

export const groupFeedSchema = z.object({
  today: day,
  members: z.array(
    z.object({
      member_id: z.string().uuid(),
      name: z.string(),
      is_me: z.boolean(),
      is_owner: z.boolean(),
      habits: z.array(habitSchema),
      workouts_shared: z.boolean(),
      workouts: z.array(workoutSchema),
    }),
  ),
});
export type GroupFeed = z.infer<typeof groupFeedSchema>;
export type GroupFeedMember = GroupFeed["members"][number];

/** Lê a resposta do banco; devolve nulo se a forma não for a esperada. */
export function parseGroupFeed(raw: unknown): GroupFeed | null {
  const parsed = groupFeedSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Nome do grupo como o banco aceita: aparado e de 2 a 40 letras. */
export function cleanGroupName(raw: string): string | null {
  const name = raw.replace(/\s+/g, " ").trim();
  return name.length >= GROUP_LIMITS.name.min && name.length <= GROUP_LIMITS.name.max ? name : null;
}

function addDays(from: string, amount: number): string {
  const date = new Date(`${from}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** Os últimos `count` dias, do mais antigo ao de hoje. */
export function lastDays(today: string, count = GROUP_STRIP_DAYS): string[] {
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
}

export interface HabitSummary {
  id: string;
  title: string;
  streak: number;
  /** Hábito de "vezes por semana" conta semanas seguidas. */
  streakUnit: "days" | "weeks";
  markedToday: boolean;
  /** Um item por dia, do mais antigo ao de hoje. */
  strip: boolean[];
  /** Dias marcados nos últimos 7. */
  week: number;
  /** Quando o hábito tem meta com quantidade. */
  goal: {
    done: number;
    target: number;
    unit: string | null;
    percent: number;
    /** Positivo: à frente do ritmo. */
    ahead: number;
    complete: boolean;
  } | null;
}

export interface WorkoutSummary {
  shared: boolean;
  strip: boolean[];
  /** Treinos, tempo e séries dos últimos 7 dias. */
  week: { count: number; days: number; seconds: number; sets: number };
}

export interface MemberSummary {
  memberId: string;
  name: string;
  isMe: boolean;
  isOwner: boolean;
  habits: HabitSummary[];
  workouts: WorkoutSummary;
  /** Nada escolhido: a pessoa ainda não compartilha nada. */
  sharesNothing: boolean;
}

export function summarizeMember(member: GroupFeedMember, today: string): MemberSummary {
  const strip = lastDays(today);
  const weekDays = new Set(lastDays(today, 7));

  const habits = member.habits.map<HabitSummary>((habit) => {
    const checked = new Set(habit.days);
    const tracker: Tracker | null = habit.tracker
      ? { ...habit.tracker, unit: habit.tracker.unit ?? null }
      : null;
    let goal: HabitSummary["goal"] = null;
    if (tracker) {
      const progress = trackerProgress(tracker, habit.done ?? 0, 0, today);
      goal = {
        done: progress.done,
        target: tracker.target,
        unit: tracker.unit ?? null,
        percent: Math.min(100, Math.round((progress.done / tracker.target) * 100)),
        ahead: progress.ahead,
        complete: progress.status === "complete",
      };
    }
    return {
      id: habit.id,
      title: habit.title,
      // Meta com quantidade não tem "sequência": o que vale é o ritmo.
      streak: tracker
        ? 0
        : habitStreak(checked, today, {
            weekdays: habit.weekdays ?? null,
            timesPerWeek: habit.times_per_week ?? null,
            pause: habit.pause ?? null,
          }),
      streakUnit: habit.times_per_week ? "weeks" : "days",
      markedToday: checked.has(today),
      strip: strip.map((d) => checked.has(d)),
      week: [...checked].filter((d) => weekDays.has(d)).length,
      goal,
    };
  });

  const done = member.workouts.filter((w) => w.day <= today);
  const inWeek = done.filter((w) => weekDays.has(w.day));
  const workoutDays = new Set(done.map((w) => w.day));

  return {
    memberId: member.member_id,
    name: member.name,
    isMe: member.is_me,
    isOwner: member.is_owner,
    habits,
    workouts: {
      shared: member.workouts_shared,
      strip: strip.map((d) => workoutDays.has(d)),
      week: {
        count: inWeek.length,
        days: new Set(inWeek.map((w) => w.day)).size,
        seconds: inWeek.reduce((total, w) => total + w.seconds, 0),
        sets: inWeek.reduce((total, w) => total + w.sets, 0),
      },
    },
    sharesNothing: member.habits.length === 0 && !member.workouts_shared,
  };
}

export interface GroupTotals {
  /** Marcações de hábitos e treinos feitos pelo grupo nos últimos 7 dias. */
  habitMarks: number;
  workouts: number;
  /** Pessoas que marcaram algo hoje. */
  activeToday: number;
}

export function groupTotals(members: MemberSummary[]): GroupTotals {
  return {
    habitMarks: members.reduce((total, m) => total + m.habits.reduce((n, h) => n + h.week, 0), 0),
    workouts: members.reduce((total, m) => total + m.workouts.week.count, 0),
    activeToday: members.filter(
      (m) => m.habits.some((h) => h.markedToday) || m.workouts.strip.at(-1) === true,
    ).length,
  };
}

/** "2h10", "45 min": a duração dos treinos como a tela mostra. */
export function formatWorkoutTime(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}h${rest ? String(rest).padStart(2, "0") : ""}`;
}
