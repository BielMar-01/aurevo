/**
 * Cronômetro por passo da receita (RN-211). O tempo vem do próprio texto do passo ("asse por 30
 * minutos", "1h30", "meia hora"): nada novo é guardado na receita. Aqui só o cálculo; os cronômetros
 * em andamento ficam no aparelho e o aviso toca na tela.
 */

export const MIN_TIMER_SECONDS = 5;
export const MAX_TIMER_SECONDS = 86_400;
/** Quantos cronômetros podem correr ao mesmo tempo. */
export const MAX_RECIPE_TIMERS = 8;
/** Quantas sugestões um passo mostra. */
const MAX_SUGGESTIONS = 4;

const PATTERN = new RegExp(
  [
    // intervalo: 40 a 45 minutos, 1-2 horas (vale o primeiro número)
    "(?<r_a>\\d+(?:[.,]\\d+)?)\\s*(?:a|à|ou|-|–)\\s*\\d+(?:[.,]\\d+)?\\s*(?<r_unit>minutos?|mins?|horas?|h|segundos?|segs?)(?![\\p{L}])",
    // 1h30, 1h30min
    "(?<hm_h>\\d+)\\s*h\\s*(?<hm_m>\\d{1,2})\\s*(?:min(?:utos?)?)?(?![\\p{L}\\d])",
    // 1 hora e 30 minutos, 1 hora e meia, 2 horas, 1,5 hora, 2h
    "(?<h>\\d+(?:[.,]\\d+)?)\\s*(?:horas?|h)(?![\\p{L}\\d])(?:\\s*e\\s*(?:(?<h_min>\\d{1,2})\\s*(?:minutos?|mins?|min)(?![\\p{L}])|(?<h_half>meia)(?![\\p{L}])))?",
    // 30 minutos, 30 min, 1,5 min
    "(?<min>\\d+(?:[.,]\\d+)?)\\s*(?:minutos?|mins?)(?![\\p{L}])",
    // 45 segundos, 45 seg, 45 s
    "(?<sec>\\d+)\\s*(?:segundos?|segs?|s)(?![\\p{L}\\d])",
    // meia hora, uma hora (e meia), um minuto
    "(?<half>meia)\\s+hora(?![\\p{L}])",
    "(?<one_h>uma)\\s+hora(?![\\p{L}])(?:\\s*e\\s*(?<one_h_half>meia)(?![\\p{L}]))?",
    "(?<one_m>um)\\s+minuto(?![\\p{L}])",
  ].join("|"),
  "giu",
);

const num = (text: string) => Number(text.replace(",", "."));

/** "30 min", "1 h", "1 h 30 min", "45 s". */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  if (minutes > 0) return rest > 0 ? `${minutes} min ${rest} s` : `${minutes} min`;
  return `${rest} s`;
}

export interface Duration {
  seconds: number;
  /** "30 min", "1 h 30 min". */
  label: string;
}

/**
 * Os tempos que o texto de um passo menciona, na ordem em que aparecem, sem repetir o mesmo tempo.
 * Num intervalo ("de 40 a 45 minutos") vale o primeiro número, para olhar no tempo mínimo.
 * Fora de 5 segundos a 24 horas, ignora.
 */
export function findDurations(text: string): Duration[] {
  const found: Duration[] = [];
  const seen = new Set<number>();
  for (const match of text.matchAll(PATTERN)) {
    const g = match.groups!;
    let seconds: number | null = null;
    if (g.r_a) {
      const unit = g.r_unit!.toLowerCase();
      seconds = num(g.r_a) * (unit.startsWith("h") ? 3600 : unit.startsWith("m") ? 60 : 1);
    } else if (g.hm_h) seconds = num(g.hm_h) * 3600 + num(g.hm_m!) * 60;
    else if (g.h) seconds = num(g.h) * 3600 + (g.h_min ? num(g.h_min) * 60 : 0) + (g.h_half ? 1800 : 0);
    else if (g.min) seconds = num(g.min) * 60;
    else if (g.sec) seconds = num(g.sec);
    else if (g.half) seconds = 1800;
    else if (g.one_h) seconds = 3600 + (g.one_h_half ? 1800 : 0);
    else if (g.one_m) seconds = 60;
    if (seconds === null) continue;
    seconds = Math.round(seconds);
    if (seconds < MIN_TIMER_SECONDS || seconds > MAX_TIMER_SECONDS || seen.has(seconds)) continue;
    seen.add(seconds);
    found.push({ seconds, label: formatDuration(seconds) });
    if (found.length === MAX_SUGGESTIONS) break;
  }
  return found;
}

export interface RecipeTimer {
  /** Um cronômetro por passo e tempo: tocar de novo no mesmo reinicia. */
  id: string;
  /** A receita e o passo, para o aviso dizer "Bolo · Massa". */
  title: string;
  seconds: number;
  /** Quando acaba, em milissegundos desde 1970. */
  endsAt: number;
  /** O aviso já tocou; fica na tela até a pessoa dispensar. */
  rung: boolean;
}

export const recipeTimerId = (listId: string, stepId: string, seconds: number) => `${listId}:${stepId}:${seconds}`;

/** Começa (ou reinicia) um cronômetro. Passando do máximo, o mais antigo sai. */
export function startRecipeTimer(
  timers: readonly RecipeTimer[],
  input: { id: string; title: string; seconds: number },
  now: number,
): RecipeTimer[] {
  if (input.seconds < MIN_TIMER_SECONDS || input.seconds > MAX_TIMER_SECONDS) return [...timers];
  const next: RecipeTimer = { ...input, endsAt: now + input.seconds * 1000, rung: false };
  const others = timers.filter((timer) => timer.id !== input.id);
  return [...others, next].slice(-MAX_RECIPE_TIMERS);
}

export const stopRecipeTimer = (timers: readonly RecipeTimer[], id: string): RecipeTimer[] =>
  timers.filter((timer) => timer.id !== id);

/** Segundos que faltam, sem passar de zero. */
export const recipeTimerLeft = (timer: RecipeTimer, now: number) => Math.max(0, Math.ceil((timer.endsAt - now) / 1000));

/** Os que acabaram e ainda não tocaram. */
export const recipeTimersDue = (timers: readonly RecipeTimer[], now: number) =>
  timers.filter((timer) => !timer.rung && timer.endsAt <= now);

export const markRecipeRung = (timers: readonly RecipeTimer[], ids: readonly string[]): RecipeTimer[] =>
  timers.map((timer) => (ids.includes(timer.id) ? { ...timer, rung: true } : timer));

/** "12:05" ou "1:02:09". */
export function timerClock(total: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

/** Lê o que está guardado no aparelho; qualquer coisa fora do formato vira lista vazia. */
export function readRecipeTimers(raw: string | null): RecipeTimer[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is RecipeTimer =>
          typeof t === "object" &&
          t !== null &&
          typeof t.id === "string" &&
          typeof t.title === "string" &&
          Number.isFinite(t.seconds) &&
          Number.isFinite(t.endsAt) &&
          typeof t.rung === "boolean",
      )
      .slice(-MAX_RECIPE_TIMERS);
  } catch {
    return [];
  }
}
