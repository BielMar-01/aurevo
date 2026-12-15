import { z } from "zod";
import { VARIATION_ROWS } from "./exercise-variations";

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
  /** O "como fazer" que a pessoa escreveu no próprio exercício. */
  description?: string;
  /** O endereço da foto que a pessoa guardou para este exercício, só dela (RN-214). */
  photo?: string;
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
  // Mais academia: peito
  ["supino-reto-halteres", "Supino reto com halteres", ["chest", "triceps", "shoulders"], ["gym"]],
  ["supino-inclinado-barra", "Supino inclinado com barra", ["chest", "shoulders", "triceps"], ["gym"]],
  ["supino-declinado", "Supino declinado", ["chest", "triceps"], ["gym"]],
  ["supino-maquina", "Supino na máquina", ["chest", "triceps"], ["gym"]],
  ["crucifixo-inclinado", "Crucifixo inclinado", ["chest", "shoulders"], ["gym"]],
  ["crossover-baixo", "Crossover na polia baixa", ["chest", "shoulders"], ["gym"]],
  ["pullover", "Pullover com halter", ["chest", "back"], ["gym"]],
  ["flexao-declinada", "Flexão declinada", ["chest", "shoulders", "triceps"], ["bodyweight"]],
  ["flexao-diamante", "Flexão diamante", ["triceps", "chest"], ["bodyweight"]],
  // Costas
  ["puxada-supinada", "Puxada supinada", ["back", "biceps"], ["gym"]],
  ["puxada-triangulo", "Puxada com triângulo", ["back", "biceps"], ["gym"]],
  ["remada-cavalinho", "Remada cavalinho", ["back", "biceps"], ["gym"]],
  ["remada-maquina", "Remada na máquina", ["back", "biceps"], ["gym"]],
  ["pulldown-corda", "Pulldown com corda", ["back"], ["gym"]],
  ["barra-fixa-supinada", "Barra fixa supinada", ["back", "biceps"], ["bodyweight", "gym"]],
  ["terra-romeno", "Levantamento terra romeno", ["hamstrings", "glutes", "back"], ["gym"]],
  ["good-morning", "Good morning", ["hamstrings", "back", "glutes"], ["gym"]],
  ["encolhimento", "Encolhimento com halteres", ["back", "shoulders"], ["gym"]],
  ["suspensao-barra", "Suspensão na barra", ["back", "forearm"], ["bodyweight", "cross"], "timed"],
  // Ombros
  ["desenvolvimento-barra", "Desenvolvimento militar com barra", ["shoulders", "triceps"], ["gym"]],
  ["desenvolvimento-maquina", "Desenvolvimento na máquina", ["shoulders", "triceps"], ["gym"]],
  ["arnold", "Arnold press", ["shoulders", "triceps"], ["gym"]],
  ["elevacao-lateral-polia", "Elevação lateral na polia", ["shoulders"], ["gym"]],
  ["face-pull", "Face pull", ["shoulders", "back"], ["gym"]],
  ["remada-alta", "Remada alta", ["shoulders", "back"], ["gym"]],
  ["crucifixo-inverso-maquina", "Crucifixo inverso na máquina", ["shoulders", "back"], ["gym"]],
  // Braços
  ["rosca-scott", "Rosca Scott", ["biceps"], ["gym"]],
  ["rosca-concentrada", "Rosca concentrada", ["biceps"], ["gym"]],
  ["rosca-polia", "Rosca na polia", ["biceps", "forearm"], ["gym"]],
  ["rosca-inversa", "Rosca inversa", ["forearm", "biceps"], ["gym"]],
  ["triceps-frances", "Tríceps francês", ["triceps"], ["gym"]],
  ["triceps-corda", "Tríceps na corda", ["triceps"], ["gym"]],
  ["triceps-coice", "Tríceps coice", ["triceps"], ["gym"]],
  ["supino-fechado", "Supino fechado", ["triceps", "chest"], ["gym"]],
  // Abdômen e lombar
  ["abdominal-infra", "Abdominal infra", ["core"], ["bodyweight"]],
  ["abdominal-maquina", "Abdominal na máquina", ["core"], ["gym"]],
  ["abdominal-polia", "Abdominal na polia", ["core"], ["gym"]],
  ["russian-twist", "Russian twist", ["core"], ["bodyweight", "gym"]],
  ["roda-abdominal", "Roda abdominal", ["core"], ["bodyweight", "gym"]],
  ["mountain-climber", "Mountain climber", ["core", "full"], ["bodyweight", "cross"]],
  ["abdominal-bicicleta", "Abdominal bicicleta", ["core"], ["bodyweight"]],
  ["dead-bug", "Dead bug", ["core"], ["bodyweight", "mobility"]],
  ["bird-dog", "Bird dog", ["core", "back"], ["bodyweight", "mobility"]],
  ["hollow-hold", "Hollow hold", ["core"], ["bodyweight", "cross"], "timed"],
  ["l-sit", "L-sit", ["core", "triceps"], ["bodyweight", "cross"], "timed"],
  // Pernas e glúteos
  ["agachamento-frontal", "Agachamento frontal", ["quads", "glutes", "core"], ["gym", "cross"]],
  ["agachamento-smith", "Agachamento no Smith", ["quads", "glutes"], ["gym"]],
  ["agachamento-hack", "Agachamento hack", ["quads", "glutes"], ["gym"]],
  ["agachamento-bulgaro", "Agachamento búlgaro", ["quads", "glutes"], ["gym", "bodyweight"]],
  ["passada", "Passada com halteres", ["quads", "glutes"], ["gym"]],
  ["step-up", "Subida no banco (step-up)", ["quads", "glutes"], ["gym", "bodyweight"]],
  ["cadeira-flexora", "Cadeira flexora", ["hamstrings"], ["gym"]],
  ["cadeira-adutora", "Cadeira adutora", ["quads"], ["gym"]],
  ["hip-thrust", "Hip thrust com barra", ["glutes", "hamstrings"], ["gym"]],
  ["ponte-gluteos", "Ponte de glúteos", ["glutes", "hamstrings"], ["bodyweight", "mobility"]],
  ["coice-polia", "Coice na polia", ["glutes"], ["gym"]],
  ["panturrilha-leg-press", "Panturrilha no leg press", ["calves"], ["gym"]],
  ["terra-sumo", "Levantamento terra sumô", ["glutes", "hamstrings", "quads"], ["gym", "cross"]],
  ["stiff-unilateral", "Stiff unilateral", ["hamstrings", "glutes"], ["gym", "bodyweight"]],
  // Mais kettlebell
  ["kb-swing-um-braco", "Swing com um braço", ["glutes", "hamstrings", "core"], ["kettlebell"]],
  ["kb-halo", "Halo com kettlebell", ["shoulders", "core"], ["kettlebell", "mobility"]],
  ["kb-high-pull", "High pull com kettlebell", ["shoulders", "back", "glutes"], ["kettlebell"]],
  ["kb-windmill", "Windmill com kettlebell", ["core", "shoulders"], ["kettlebell", "mobility"]],
  ["kb-farmer-walk", "Caminhada do fazendeiro com kettlebell", ["full", "forearm"], ["kettlebell", "cross"], "timed"],
  ["kb-rack-squat", "Agachamento rack com kettlebell", ["quads", "glutes", "core"], ["kettlebell"]],
  ["kb-deadlift", "Levantamento terra com kettlebell", ["hamstrings", "glutes", "back"], ["kettlebell"]],
  ["kb-row", "Remada com kettlebell", ["back", "biceps"], ["kettlebell"]],
  ["kb-thruster", "Thruster com kettlebell", ["full"], ["kettlebell", "cross"]],
  ["kb-clean-press", "Clean and press com kettlebell", ["full", "shoulders"], ["kettlebell"]],
  ["kb-push-press", "Push press com kettlebell", ["shoulders", "triceps", "quads"], ["kettlebell"]],
  ["kb-bottoms-up", "Press bottoms-up com kettlebell", ["shoulders", "core", "forearm"], ["kettlebell"]],
  ["kb-lunge", "Afundo com kettlebell", ["quads", "glutes"], ["kettlebell"]],
  ["kb-russian-twist", "Russian twist com kettlebell", ["core"], ["kettlebell"]],
  ["kb-single-leg-deadlift", "Terra unilateral com kettlebell", ["hamstrings", "glutes", "core"], ["kettlebell"]],
  ["kb-sumo-squat", "Agachamento sumô com kettlebell", ["quads", "glutes"], ["kettlebell"]],
  // Mais cross
  ["kipping-pull-up", "Kipping pull-up", ["back", "biceps", "core"], ["cross"]],
  ["muscle-up", "Muscle-up", ["back", "chest", "triceps"], ["cross"]],
  ["handstand-push-up", "Handstand push-up", ["shoulders", "triceps"], ["cross"]],
  ["pistol-squat", "Pistol squat", ["quads", "glutes", "core"], ["cross", "bodyweight"]],
  ["overhead-squat", "Overhead squat", ["quads", "shoulders", "core"], ["cross"]],
  ["snatch", "Snatch com barra", ["full"], ["cross"]],
  ["power-clean", "Power clean", ["full"], ["cross", "gym"]],
  ["push-press", "Push press com barra", ["shoulders", "triceps", "quads"], ["cross", "gym"]],
  ["push-jerk", "Push jerk", ["shoulders", "triceps", "quads"], ["cross"]],
  ["sumo-deadlift-high-pull", "Sumo deadlift high pull", ["full"], ["cross"]],
  ["rope-climb", "Subida na corda", ["back", "biceps", "forearm"], ["cross"]],
  ["sled-push", "Empurrar o trenó", ["quads", "glutes", "calves"], ["cross"], "timed"],
  ["sled-pull", "Puxar o trenó", ["hamstrings", "glutes", "back"], ["cross"], "timed"],
  ["sandbag-clean", "Clean com saco de areia", ["full"], ["cross"]],
  ["sandbag-carry", "Carregar o saco de areia", ["full", "core"], ["cross"], "timed"],
  ["ghd-sit-up", "GHD sit-up", ["core"], ["cross"]],
  ["v-up", "V-up", ["core"], ["bodyweight", "cross"]],
  ["dumbbell-snatch", "Snatch com halter", ["full", "shoulders"], ["cross", "gym"]],
  ["devil-press", "Devil press", ["full"], ["cross"]],
  ["man-maker", "Man maker", ["full"], ["cross"]],
  ["slam-ball", "Slam ball", ["full", "core"], ["cross"]],
  ["bear-crawl", "Bear crawl", ["full", "core"], ["cross", "bodyweight"], "timed"],
  ["handstand-hold", "Parada de mão na parede", ["shoulders", "core"], ["cross", "bodyweight"], "timed"],
  ["salto-lateral", "Salto lateral", ["quads", "calves"], ["cross", "bodyweight"]],
  ["ski-erg", "Ski erg", ["full", "back"], ["cross", "gym"], "timed"],
  ["assault-bike", "Assault bike", ["full", "quads"], ["cross"], "timed"],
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

export const CATALOG: readonly Exercise[] = [
  ...ROWS,
  // As variações (sentado, em pé, na polia...) são exercícios do catálogo, com família própria.
  ...VARIATION_ROWS.map(([id, name, muscles, modalities, , timed]): Row => [id, name, muscles, modalities, timed]),
].map(([id, name, muscles, modalities, timed]) => ({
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
