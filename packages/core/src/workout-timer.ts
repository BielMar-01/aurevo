/**
 * Treinos por tempo. Cada modelo vira uma sequência de fases (preparo, esforço, pausa...), e a
 * fase atual sai da hora do relógio: com a tela apagada ou o app fechado, nada se perde.
 */
import { z } from "zod";

export const TIMER_KINDS = {
  interval: { label: "Intervalado", hint: "HIIT, Tabata e funcional: esforço e pausa em rodadas." },
  rounds: { label: "Rounds", hint: "Lutas: rounds com intervalo e aviso nos segundos finais." },
  sprints: { label: "Tiros", hint: "Corrida: tiros por tempo ou distância, com recuperação." },
  continuous: { label: "Contínuo", hint: "Corrida, bicicleta ou caminhada: tempo e distância." },
  emom: { label: "EMOM", hint: "Cross: uma tarefa a cada minuto." },
  amrap: { label: "AMRAP", hint: "Cross: o máximo de rodadas dentro do tempo." },
  fortime: { label: "Por tempo", hint: "Cross: cronômetro até terminar, com limite se quiser." },
} as const;
export type TimerKind = keyof typeof TIMER_KINDS;

/** O que um treino planejado pode durar no máximo. */
export const MAX_PLANNED_SECONDS = 6 * 3600;

const int = (min: number, max: number) => z.number().int().min(min).max(max);
const prepare_s = int(0, 600);
const note = z.string().trim().min(1).max(200).optional();

/** As mesmas regras estão no banco (workout_timer_ok). */
export const timerConfigSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("interval"),
      prepare_s,
      work_s: int(1, 3600),
      rest_s: int(0, 3600),
      rounds: int(1, 100),
    }),
    z.strictObject({
      kind: z.literal("rounds"),
      prepare_s,
      work_s: int(10, 3600),
      rest_s: int(0, 3600),
      rounds: int(1, 50),
      /** Aviso quando faltar isto para acabar o round; zero: sem aviso. */
      warn_s: int(0, 60),
    }),
    z.strictObject({
      kind: z.literal("sprints"),
      warmup_s: int(0, 3600),
      /** Tiro por tempo ou por distância: um dos dois. */
      work_s: int(1, 3600).optional(),
      distance_m: int(10, 100_000).optional(),
      rest_s: int(0, 3600),
      rounds: int(1, 100),
      cooldown_s: int(0, 3600),
    }),
    z.strictObject({ kind: z.literal("continuous"), target_s: int(60, MAX_PLANNED_SECONDS).optional() }),
    z.strictObject({ kind: z.literal("emom"), prepare_s, minutes: int(1, 120), note }),
    z.strictObject({ kind: z.literal("amrap"), prepare_s, total_s: int(60, 7200), note }),
    z.strictObject({ kind: z.literal("fortime"), prepare_s, cap_s: int(60, 7200).optional(), note }),
  ])
  .superRefine((config, context) => {
    const fail = (message: string) => context.addIssue({ code: "custom", message });
    if (config.kind === "sprints" && (config.work_s === undefined) === (config.distance_m === undefined)) {
      fail("tiro por tempo ou por distância");
    }
    if (config.kind === "rounds" && config.warn_s >= config.work_s) fail("aviso maior que o round");
    const planned = timerPhases(config).reduce((sum, phase) => sum + (phase.seconds ?? 0), 0);
    if (planned > MAX_PLANNED_SECONDS) fail("passa de 6 horas");
  });
export type TimerConfig = z.infer<typeof timerConfigSchema>;

export const TIMER_DEFAULTS: { [K in TimerKind]: Extract<TimerConfig, { kind: K }> } = {
  interval: { kind: "interval", prepare_s: 10, work_s: 40, rest_s: 20, rounds: 10 },
  rounds: { kind: "rounds", prepare_s: 10, work_s: 180, rest_s: 60, rounds: 3, warn_s: 10 },
  sprints: { kind: "sprints", warmup_s: 300, work_s: 60, rest_s: 90, rounds: 6, cooldown_s: 300 },
  continuous: { kind: "continuous" },
  emom: { kind: "emom", prepare_s: 10, minutes: 10 },
  amrap: { kind: "amrap", prepare_s: 10, total_s: 720 },
  fortime: { kind: "fortime", prepare_s: 10 },
};

export const TABATA: Extract<TimerConfig, { kind: "interval" }> = {
  kind: "interval", prepare_s: 10, work_s: 20, rest_s: 10, rounds: 8,
};

export type PhaseType = "prepare" | "warmup" | "work" | "rest" | "cooldown";

export const PHASE_NAMES: Record<PhaseType, string> = {
  prepare: "Prepare-se",
  warmup: "Aquecimento",
  work: "Esforço",
  rest: "Pausa",
  cooldown: "Volta à calma",
};

export interface Phase {
  type: PhaseType;
  /** null: só acaba quando a pessoa disser. */
  seconds: number | null;
  /** Acaba pelo toque da pessoa; com `seconds`, esse é o limite. */
  open?: boolean;
  /** Qual rodada, tiro ou minuto. */
  round?: number;
}

export function timerPhases(config: TimerConfig): Phase[] {
  const phases: Phase[] = [];
  const add = (type: PhaseType, seconds: number | null, extra: Partial<Phase> = {}) => {
    if (seconds !== 0) phases.push({ type, seconds, ...extra });
  };
  const repeat = (rounds: number, work: (round: number) => void, rest: number) => {
    for (let round = 1; round <= rounds; round++) {
      work(round);
      // Depois da última rodada, não há pausa.
      if (round < rounds) add("rest", rest, { round });
    }
  };
  switch (config.kind) {
    case "interval":
    case "rounds":
      add("prepare", config.prepare_s);
      repeat(config.rounds, (round) => add("work", config.work_s, { round }), config.rest_s);
      break;
    case "sprints":
      add("warmup", config.warmup_s);
      repeat(
        config.rounds,
        (round) =>
          config.work_s !== undefined
            ? add("work", config.work_s, { round })
            : add("work", null, { round, open: true }),
        config.rest_s,
      );
      add("cooldown", config.cooldown_s);
      break;
    case "continuous":
      add("work", null, { open: true });
      break;
    case "emom":
      add("prepare", config.prepare_s);
      for (let round = 1; round <= config.minutes; round++) add("work", 60, { round });
      break;
    case "amrap":
      add("prepare", config.prepare_s);
      add("work", config.total_s);
      break;
    case "fortime":
      add("prepare", config.prepare_s);
      add("work", config.cap_s ?? null, { open: true });
      break;
  }
  return phases;
}

/** Quantas rodadas, tiros ou minutos há no total; zero quando o modelo não conta isso. */
export const totalRounds = (config: TimerConfig) =>
  config.kind === "interval" || config.kind === "rounds" || config.kind === "sprints"
    ? config.rounds
    : config.kind === "emom"
      ? config.minutes
      : 0;

/** Nestes, quem conta as rodadas é a pessoa. */
export const countsByHand = (kind: TimerKind) => kind === "amrap" || kind === "fortime";

export interface ActiveTimer {
  id: string;
  config: TimerConfig;
  startedAt: string;
  pausedMs: number;
  pausedAt: string | null;
  /** Fases encerradas antes da hora (pular ou "terminei"), no tempo do treino. */
  marks: { phase: number; ms: number }[];
  /** Quando a pessoa encerrou o treino antes do fim, no tempo do treino. */
  endedMs: number | null;
  /** Rodadas contadas à mão. */
  count: number;
}

const iso = (ms: number) => new Date(ms).toISOString();

export const startTimer = (id: string, config: TimerConfig, now: number): ActiveTimer => ({
  id,
  config,
  startedAt: iso(now),
  pausedMs: 0,
  pausedAt: null,
  marks: [],
  endedMs: null,
  count: 0,
});

/** O tempo do treino em milissegundos, sem as pausas. */
const clockMs = (timer: ActiveTimer, now: number) =>
  Math.max(
    0,
    (timer.pausedAt ? Date.parse(timer.pausedAt) : now) - Date.parse(timer.startedAt) - timer.pausedMs,
  );

interface Walked {
  /** A fase em que o relógio está; igual ao total de fases quando acabou. */
  index: number;
  /** Quanto durou cada fase já encerrada. */
  spent: number[];
  /** Quando a fase atual começou. */
  from: number;
}

/** Anda pelas fases até o instante pedido. */
function walk(timer: ActiveTimer, phases: Phase[], at: number): Walked {
  const spent: number[] = [];
  let from = 0;
  for (let index = 0; index < phases.length; index++) {
    const phase = phases[index]!;
    const mark = timer.marks.find((m) => m.phase === index)?.ms;
    const limit = phase.seconds === null ? Infinity : from + phase.seconds * 1000;
    const end = Math.min(limit, mark ?? Infinity);
    if (at < end) return { index, spent, from };
    spent.push(end - from);
    from = end;
  }
  return { index: phases.length, spent, from };
}

export interface TimerState {
  finished: boolean;
  /** Ausente quando acabou. */
  phase?: Phase;
  index: number;
  next?: Phase;
  /** Tempo do treino até aqui (ou até o fim), em segundos. */
  elapsed: number;
  /** Quanto já passou na fase atual. */
  inPhase: number;
  /** Quanto falta na fase atual; null quando ela não tem limite. */
  left: number | null;
}

export function timerState(timer: ActiveTimer, now: number): TimerState {
  const phases = timerPhases(timer.config);
  const clock = clockMs(timer, now);
  const at = timer.endedMs === null ? clock : Math.min(clock, timer.endedMs);
  const { index, from } = walk(timer, phases, at);
  const over = index >= phases.length;
  const finished = over || timer.endedMs !== null;
  const phase = finished ? undefined : phases[index];
  const into = Math.max(0, at - from);
  return {
    finished,
    phase,
    index,
    next: finished ? undefined : phases[index + 1],
    elapsed: Math.floor((over ? from : at) / 1000),
    inPhase: Math.floor(into / 1000),
    left:
      phase?.seconds != null
        ? Math.max(0, Math.min(phase.seconds, Math.ceil((phase.seconds * 1000 - into) / 1000)))
        : null,
  };
}

export type TimerAction =
  | { type: "pause" }
  | { type: "resume" }
  /** Encerra a fase indicada agora: pular uma pausa ou dizer que o esforço terminou. */
  | { type: "next"; phase: number }
  /** Encerra o treino antes do fim. */
  | { type: "end" }
  | { type: "count"; by: 1 | -1 };

/**
 * Preparo, pausa e volta à calma podem ser pulados; o esforço sem hora marcada acaba pelo toque.
 * O esforço com tempo não se pula: contaria como feito o que não foi.
 */
export const canEndPhase = (phase: Phase) => phase.type !== "work" || Boolean(phase.open);

export function reduceTimer(timer: ActiveTimer, action: TimerAction, now: number): ActiveTimer {
  switch (action.type) {
    case "pause":
      return timer.pausedAt || timerState(timer, now).finished ? timer : { ...timer, pausedAt: iso(now) };
    case "resume":
      return timer.pausedAt
        ? {
            ...timer,
            pausedAt: null,
            pausedMs: timer.pausedMs + Math.max(0, now - Date.parse(timer.pausedAt)),
          }
        : timer;
    case "next": {
      const state = timerState(timer, now);
      // Um toque atrasado não pode pular a fase seguinte.
      if (state.finished || state.index !== action.phase || !canEndPhase(state.phase!)) return timer;
      return { ...timer, marks: [...timer.marks, { phase: action.phase, ms: clockMs(timer, now) }] };
    }
    case "end":
      return timerState(timer, now).finished ? timer : { ...timer, endedMs: clockMs(timer, now) };
    case "count":
      return { ...timer, count: Math.max(0, Math.min(1000, timer.count + action.by)) };
  }
}

export const timerResultSchema = z.strictObject({
  /** Foi até o fim, sem encerrar antes. */
  completed: z.boolean(),
  /** Tempo em esforço. */
  work_s: int(0, 86_400),
  /** Rodadas, tiros ou minutos feitos; no AMRAP e no Por tempo, as contadas. */
  rounds: int(0, 1000),
  distance_m: int(1, 1_000_000).optional(),
  /** O tempo de cada tiro por distância. */
  splits: z.array(int(0, 86_400)).max(100).optional(),
});
export type TimerResult = z.infer<typeof timerResultSchema>;

export const timerRecordSchema = z.strictObject({ config: timerConfigSchema, result: timerResultSchema });
export type TimerRecord = z.infer<typeof timerRecordSchema>;

export interface TimerOutcome {
  seconds: number;
  startedAt: string;
  finishedAt: string;
  result: TimerResult;
}

/** O que foi feito até agora. null: o esforço nem começou, então não há o que guardar. */
export function timerOutcome(timer: ActiveTimer, now: number): TimerOutcome | null {
  const phases = timerPhases(timer.config);
  const clock = clockMs(timer, now);
  const at = timer.endedMs === null ? clock : Math.min(clock, timer.endedMs);
  const { index, spent, from } = walk(timer, phases, at);
  const over = index >= phases.length;
  const total = over ? from : at;

  const done = phases.flatMap((phase, i) => (phase.type === "work" && i < spent.length ? [spent[i]!] : []));
  const partial = !over && phases[index]?.type === "work" ? at - from : 0;
  const workMs = done.reduce((sum, ms) => sum + ms, 0) + partial;
  if (workMs < 1000) return null;

  const seconds = (ms: number) => Math.min(86_400, Math.floor(ms / 1000));
  const rounds = countsByHand(timer.config.kind)
    ? timer.count
    : totalRounds(timer.config) > 0
      ? done.length
      : 0;
  const started = Date.parse(timer.startedAt);
  const pausedNow = timer.pausedAt ? Math.max(0, now - Date.parse(timer.pausedAt)) : 0;
  return {
    seconds: seconds(total),
    startedAt: timer.startedAt,
    // O fim é quando a sequência acabou, mesmo que o app só tenha sido aberto depois.
    finishedAt: iso(Math.max(started, Math.min(now, started + total + timer.pausedMs + pausedNow))),
    result: {
      completed: over && timer.endedMs === null,
      work_s: seconds(workMs),
      rounds,
      ...(timer.config.kind === "sprints" && timer.config.distance_m !== undefined && done.length > 0
        ? { splits: done.map(seconds) }
        : {}),
    },
  };
}

const clockText = (total: number) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
};

/** "400 m" ou "5,2 km". */
export const formatDistance = (meters: number) =>
  meters < 1000
    ? `${meters} m`
    : `${(meters / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} km`;

/** Quilômetros digitados, em metros. Vazio: undefined. Texto que não é distância: null. */
export function parseKilometers(typed: string): number | undefined | null {
  const text = typed.trim().replace(/\s*km$/i, "");
  if (!text) return undefined;
  if (!/^\d{1,3}([.,]\d{1,3})?$/.test(text)) return null;
  const meters = Math.round(Number(text.replace(",", ".")) * 1000);
  return meters >= 1 && meters <= 1_000_000 ? meters : null;
}

/** "5:30/km". */
export function formatPace(seconds: number, meters: number): string {
  const perKm = Math.round(seconds / (meters / 1000));
  return `${Math.floor(perKm / 60)}:${String(perKm % 60).padStart(2, "0")}/km`;
}

const duration = (total: number) => {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds} s`;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "8 rodadas de 20 s, com 10 s de pausa". */
export function describeTimer(config: TimerConfig): string {
  switch (config.kind) {
    case "interval":
    case "rounds": {
      const unit = config.kind === "rounds" ? ["round", "rounds"] : ["rodada", "rodadas"];
      const rest = config.rest_s > 0 ? `, com ${duration(config.rest_s)} de pausa` : "";
      return `${plural(config.rounds, unit[0]!, unit[1]!)} de ${duration(config.work_s)}${rest}`;
    }
    case "sprints": {
      const each = config.distance_m !== undefined ? formatDistance(config.distance_m) : duration(config.work_s!);
      const rest = config.rest_s > 0 ? `, recuperação de ${duration(config.rest_s)}` : "";
      return `${plural(config.rounds, "tiro", "tiros")} de ${each}${rest}`;
    }
    case "continuous":
      return config.target_s ? `meta de ${duration(config.target_s)}` : "sem tempo marcado";
    case "emom":
      return plural(config.minutes, "minuto", "minutos");
    case "amrap":
      return `${duration(config.total_s)} no total`;
    case "fortime":
      return config.cap_s ? `limite de ${duration(config.cap_s)}` : "sem limite";
  }
}

/** O resumo de um treino por tempo já feito. */
export function timerSummary({ config, result }: TimerRecord, seconds: number): string {
  const parts: string[] = [clockText(seconds)];
  const of = totalRounds(config);
  if (of > 0) {
    const unit =
      config.kind === "sprints" ? ["tiro", "tiros"] : config.kind === "emom" ? ["minuto", "minutos"] : config.kind === "rounds" ? ["round", "rounds"] : ["rodada", "rodadas"];
    parts.push(`${result.rounds} de ${plural(of, unit[0]!, unit[1]!)}`);
  }
  // No Por tempo, contar rodadas é opcional.
  if (config.kind === "amrap" || (config.kind === "fortime" && result.rounds > 0)) {
    parts.push(plural(result.rounds, "rodada", "rodadas"));
  }
  if (config.kind === "sprints" && config.distance_m !== undefined) {
    parts[parts.length - 1] += ` de ${formatDistance(config.distance_m)}`;
    if (result.splits?.length) {
      const average = Math.round(result.splits.reduce((a, b) => a + b, 0) / result.splits.length);
      parts.push(`média ${clockText(average)}`);
    }
  }
  if (result.distance_m) {
    parts.push(formatDistance(result.distance_m) + (config.kind === "sprints" ? " no total" : ""));
    if (config.kind === "continuous" && result.work_s > 0) parts.push(formatPace(result.work_s, result.distance_m));
  }
  return parts.join(" · ");
}
