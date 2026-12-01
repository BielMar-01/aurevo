import { z } from "zod";

/** Grupos musculares usados na busca e nos filtros. */
export const MUSCLES = {
  chest: "Peito",
  back: "Costas",
  shoulders: "Ombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  forearm: "Antebraço",
  core: "Abdômen e lombar",
  quads: "Quadríceps",
  hamstrings: "Posterior de coxa",
  glutes: "Glúteos",
  calves: "Panturrilha",
  full: "Corpo todo",
} as const;
export type Muscle = keyof typeof MUSCLES;

export const MODALITIES = {
  gym: "Academia",
  kettlebell: "Kettlebell",
  cross: "Cross",
  fight: "Lutas",
  running: "Corrida",
  bodyweight: "Peso do corpo",
  mobility: "Mobilidade",
  other: "Outras",
} as const;
export type Modality = keyof typeof MODALITIES;

export interface Exercise {
  /** Chave do catálogo ou, no exercício próprio, o id dele. */
  id: string;
  name: string;
  /** O primeiro é o que mais trabalha. */
  muscles: Muscle[];
  modalities: Modality[];
  /** Como ele costuma ser contado: preenche a ficha de início. */
  timed?: boolean;
  /** Criado pela própria pessoa. */
  custom?: boolean;
}

type Row = [id: string, name: string, muscles: Muscle[], modalities: Modality[], timed?: "timed"];

const ROWS: Row[] = [
  // Peito
  ["supino-reto", "Supino reto com barra", ["chest", "triceps", "shoulders"], ["gym"]],
  ["supino-inclinado", "Supino inclinado com halteres", ["chest", "shoulders", "triceps"], ["gym"]],
  ["crucifixo", "Crucifixo com halteres", ["chest"], ["gym"]],
  ["peck-deck", "Peck deck (voador)", ["chest"], ["gym"]],
  ["crossover", "Crossover na polia", ["chest"], ["gym"]],
  ["flexao", "Flexão de braço", ["chest", "triceps", "shoulders"], ["bodyweight", "cross"]],
  // Costas
  ["barra-fixa", "Barra fixa", ["back", "biceps"], ["bodyweight", "gym", "cross"]],
  ["puxada-frontal", "Puxada frontal", ["back", "biceps"], ["gym"]],
  ["remada-curvada", "Remada curvada com barra", ["back", "biceps"], ["gym"]],
  ["remada-baixa", "Remada baixa na polia", ["back", "biceps"], ["gym"]],
  ["remada-unilateral", "Remada unilateral com halter", ["back", "biceps"], ["gym"]],
  // Ombros
  ["desenvolvimento", "Desenvolvimento com halteres", ["shoulders", "triceps"], ["gym"]],
  ["elevacao-lateral", "Elevação lateral", ["shoulders"], ["gym"]],
  ["elevacao-frontal", "Elevação frontal", ["shoulders"], ["gym"]],
  ["crucifixo-inverso", "Crucifixo inverso", ["shoulders", "back"], ["gym"]],
  // Braços
  ["rosca-direta", "Rosca direta com barra", ["biceps", "forearm"], ["gym"]],
  ["rosca-alternada", "Rosca alternada com halteres", ["biceps"], ["gym"]],
  ["rosca-martelo", "Rosca martelo", ["biceps", "forearm"], ["gym"]],
  ["triceps-polia", "Tríceps na polia", ["triceps"], ["gym"]],
  ["triceps-testa", "Tríceps testa", ["triceps"], ["gym"]],
  ["mergulho-banco", "Mergulho no banco", ["triceps", "chest"], ["bodyweight"]],
  ["mergulho-paralelas", "Mergulho nas paralelas", ["triceps", "chest"], ["bodyweight", "gym"]],
  ["rosca-punho", "Rosca de punho", ["forearm"], ["gym"]],
  // Abdômen e lombar
  ["prancha", "Prancha", ["core"], ["bodyweight"], "timed"],
  ["prancha-lateral", "Prancha lateral", ["core"], ["bodyweight"], "timed"],
  ["abdominal", "Abdominal curto", ["core"], ["bodyweight"]],
  ["elevacao-pernas", "Elevação de pernas", ["core"], ["bodyweight", "gym"]],
  ["extensao-lombar", "Extensão lombar", ["core", "glutes"], ["gym", "bodyweight"]],
  // Pernas e glúteos
  ["agachamento-barra", "Agachamento com barra", ["quads", "glutes"], ["gym"]],
  ["agachamento-livre", "Agachamento sem peso", ["quads", "glutes"], ["bodyweight", "cross"]],
  ["leg-press", "Leg press", ["quads", "glutes"], ["gym"]],
  ["cadeira-extensora", "Cadeira extensora", ["quads"], ["gym"]],
  ["afundo", "Afundo", ["quads", "glutes"], ["gym", "bodyweight"]],
  ["levantamento-terra", "Levantamento terra", ["hamstrings", "glutes", "back"], ["gym", "cross"]],
  ["stiff", "Stiff", ["hamstrings", "glutes"], ["gym"]],
  ["mesa-flexora", "Mesa flexora", ["hamstrings"], ["gym"]],
  ["elevacao-pelvica", "Elevação pélvica", ["glutes", "hamstrings"], ["gym", "bodyweight"]],
  ["cadeira-abdutora", "Cadeira abdutora", ["glutes"], ["gym"]],
  ["panturrilha-pe", "Panturrilha em pé", ["calves"], ["gym", "bodyweight"]],
  ["panturrilha-sentado", "Panturrilha sentado", ["calves"], ["gym"]],
  // Kettlebell
  ["kettlebell-swing", "Kettlebell swing", ["glutes", "hamstrings", "core"], ["kettlebell", "cross"]],
  ["kettlebell-goblet", "Agachamento goblet", ["quads", "glutes"], ["kettlebell", "gym"]],
  ["kettlebell-clean", "Kettlebell clean", ["full"], ["kettlebell"]],
  ["kettlebell-snatch", "Kettlebell snatch", ["full"], ["kettlebell"]],
  ["kettlebell-press", "Desenvolvimento com kettlebell", ["shoulders", "triceps"], ["kettlebell"]],
  ["turkish-get-up", "Turkish get-up", ["full", "core"], ["kettlebell"]],
  // Cross
  ["burpee", "Burpee", ["full"], ["cross", "bodyweight"]],
  ["box-jump", "Salto na caixa", ["quads", "glutes"], ["cross"]],
  ["thruster", "Thruster", ["full"], ["cross"]],
  ["wall-ball", "Wall ball", ["full"], ["cross"]],
  ["double-under", "Pular corda (double under)", ["calves", "full"], ["cross"]],
  ["toes-to-bar", "Toes to bar", ["core"], ["cross"]],
  ["clean-and-jerk", "Clean and jerk", ["full"], ["cross"]],
  ["remo-ergometro", "Remo ergômetro", ["full", "back"], ["cross", "gym"], "timed"],
  // Lutas
  ["pular-corda", "Pular corda", ["calves", "full"], ["fight", "bodyweight"], "timed"],
  ["sombra", "Sombra", ["full"], ["fight"], "timed"],
  ["saco-de-pancada", "Saco de pancada", ["full"], ["fight"], "timed"],
  ["manopla", "Manopla", ["full"], ["fight"], "timed"],
  ["chutes", "Chutes no saco", ["glutes", "quads", "core"], ["fight"], "timed"],
  ["sprawl", "Sprawl", ["full"], ["fight", "bodyweight"]],
  // Corrida e cardio
  ["corrida", "Corrida", ["quads", "hamstrings", "calves", "glutes"], ["running"], "timed"],
  ["tiro-corrida", "Tiro de corrida", ["quads", "hamstrings", "glutes"], ["running"], "timed"],
  ["trote", "Trote", ["quads", "calves"], ["running"], "timed"],
  ["caminhada", "Caminhada", ["calves", "quads"], ["running", "other"], "timed"],
  ["bicicleta", "Bicicleta", ["quads"], ["gym", "other"], "timed"],
  ["eliptico", "Elíptico", ["full"], ["gym", "other"], "timed"],
  // Mobilidade
  ["mobilidade-quadril", "Mobilidade de quadril", ["glutes"], ["mobility"], "timed"],
  ["mobilidade-ombro", "Mobilidade de ombro", ["shoulders"], ["mobility"], "timed"],
  ["mobilidade-tornozelo", "Mobilidade de tornozelo", ["calves"], ["mobility"], "timed"],
  ["alongamento-posterior", "Alongamento de posterior", ["hamstrings"], ["mobility"], "timed"],
  ["gato-vaca", "Gato e vaca", ["core", "back"], ["mobility"], "timed"],
];

export const CATALOG: readonly Exercise[] = ROWS.map(([id, name, muscles, modalities, timed]) => ({
  id,
  name,
  muscles,
  modalities,
  ...(timed ? { timed: true } : {}),
}));

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export interface ExerciseFilter {
  text?: string;
  muscle?: Muscle | "";
  modality?: Modality | "";
}

/**
 * Busca por nome, sem ligar para acento, com todas as palavras em qualquer ordem. No filtro de
 * músculo, quem tem o músculo como principal vem antes.
 */
export function findExercises(exercises: readonly Exercise[], filter: ExerciseFilter): Exercise[] {
  const words = plain(filter.text ?? "").split(/\s+/).filter(Boolean);
  const { muscle, modality } = filter;
  const rank = (exercise: Exercise) => (muscle && exercise.muscles[0] !== muscle ? 1 : 0);
  return exercises
    .filter((exercise) => {
      const name = plain(exercise.name);
      return (
        words.every((word) => name.includes(word)) &&
        (!muscle || exercise.muscles.includes(muscle)) &&
        (!modality || exercise.modalities.includes(modality))
      );
    })
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "pt-BR"));
}

// ---------- Fichas ----------

export const SHEET_LIMITS = {
  name: 60,
  entries: 40,
  sets: 20,
  reps: 999,
  seconds: 7200,
  restSeconds: 900,
  loadGrams: 1_000_000,
} as const;

const muscleKeys = Object.keys(MUSCLES) as [Muscle, ...Muscle[]];

/** Um exercício dentro da ficha. A mesma regra está no banco (workout_entries_ok). */
export const sheetEntrySchema = z
  .strictObject({
    id: z.guid(),
    exercise: z.string().min(1).max(60),
    /** Guardado junto: quem recebe a ficha vê o nome mesmo de um exercício próprio. */
    name: z.string().trim().min(1).max(SHEET_LIMITS.name),
    muscle: z.enum(muscleKeys),
    sets: z.number().int().min(1).max(SHEET_LIMITS.sets),
    reps: z.number().int().min(1).max(SHEET_LIMITS.reps).optional(),
    seconds: z.number().int().min(1).max(SHEET_LIMITS.seconds).optional(),
    load_g: z.number().int().min(0).max(SHEET_LIMITS.loadGrams).optional(),
    rest_s: z.number().int().min(0).max(SHEET_LIMITS.restSeconds),
  })
  .refine((entry) => (entry.reps === undefined) !== (entry.seconds === undefined), {
    message: "repetições ou tempo, um dos dois",
  });
export type SheetEntry = z.infer<typeof sheetEntrySchema>;

export const sheetChangeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), entry: sheetEntrySchema }),
  z.object({ type: z.literal("edit"), entry: sheetEntrySchema }),
  z.object({ type: z.literal("remove"), id: z.guid() }),
  // Para uma posição, e não "um para cima": reenviar não anda duas vezes.
  z.object({ type: z.literal("move"), id: z.guid(), to: z.number().int().min(0).max(SHEET_LIMITS.entries) }),
]);
export type SheetChange = z.infer<typeof sheetChangeSchema>;

/**
 * A ficha depois da mudança, ou o motivo de não dar. Reenviar a mesma mudança não muda nada.
 */
export function changeSheet(
  entries: readonly SheetEntry[],
  change: SheetChange,
): { entries: SheetEntry[] } | { error: "full" | "missing" } {
  const at = (id: string) => entries.findIndex((entry) => entry.id === id);
  if (change.type === "add") {
    if (at(change.entry.id) >= 0) return { entries: [...entries] };
    if (entries.length >= SHEET_LIMITS.entries) return { error: "full" };
    return { entries: [...entries, change.entry] };
  }
  if (change.type === "edit") {
    if (at(change.entry.id) < 0) return { error: "missing" };
    return { entries: entries.map((e) => (e.id === change.entry.id ? change.entry : e)) };
  }
  const index = at(change.id);
  if (change.type === "remove") return { entries: entries.filter((e) => e.id !== change.id) };
  if (index < 0) return { error: "missing" };
  const next = entries.filter((e) => e.id !== change.id);
  next.splice(Math.max(0, Math.min(change.to, next.length)), 0, entries[index]!);
  return { entries: next };
}

/** "45 s", "1 min", "1 min 30 s". */
export function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds} s`;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`;
}

/** 22500 vira "22,5 kg". */
export const formatLoad = (grams: number) =>
  `${(grams / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;

/** Quilos digitados, em gramas. Vazio: sem carga (undefined). Texto que não é peso: null. */
export function parseLoad(typed: string): number | undefined | null {
  const text = typed.trim().replace(/\s*kg$/i, "");
  if (!text) return undefined;
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(text)) return null;
  const grams = Math.round(Number(text.replace(",", ".")) * 1000);
  return grams <= SHEET_LIMITS.loadGrams ? grams : null;
}

/** "4 × 10 · 22,5 kg · descanso 1 min 30 s". */
export function entrySummary(entry: SheetEntry): string {
  const amount = entry.reps !== undefined ? String(entry.reps) : formatSeconds(entry.seconds ?? 0);
  return [
    `${entry.sets} × ${amount}`,
    ...(entry.load_g ? [formatLoad(entry.load_g)] : []),
    ...(entry.rest_s ? [`descanso ${formatSeconds(entry.rest_s)}`] : []),
  ].join(" · ");
}
