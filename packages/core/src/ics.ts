/**
 * Calendário externo (RN-153): exportar e importar arquivos .ics (iCalendar, RFC 5545), o formato
 * que Google Agenda, Apple Calendário e Outlook entendem. Só o que a Aurevo sabe representar.
 */
import { dueAtFromDay, timeInSaoPaulo, todayInSaoPaulo } from "./day";
import type { RepeatRule, TaskRepeat } from "./recurrence";

/** Um compromisso para sair no arquivo. */
export interface IcsEvent {
  id: string;
  title: string;
  /** Instante do vencimento. */
  dueAt: string;
  /** Com horário marcado; sem ele, vira um evento de dia inteiro. */
  timed: boolean;
  repeat?: { freq: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY"; every?: number | null; weekdays?: number[] | null; until?: string | null };
}

const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const compactDay = (day: string) => day.replaceAll("-", "");
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Vírgula, ponto e vírgula, barra e quebra de linha têm de ser escapados no texto. */
export const escapeIcsText = (text: string) =>
  text.replaceAll("\\", "\\\\").replaceAll(";", "\;").replaceAll(",", "\\,").replace(/\r?\n/g, "\\n");

/** Linhas de no máximo 75 bytes; a continuação começa com um espaço. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    // A primeira linha cabe 75 bytes; as seguintes 74, porque levam o espaço.
    if (size + bytes > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const utc = (instant: string) => new Date(instant).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function rrule(repeat: NonNullable<IcsEvent["repeat"]>): string {
  const parts = [`FREQ=${repeat.freq}`];
  if (repeat.every && repeat.every > 1) parts.push(`INTERVAL=${repeat.every}`);
  if (repeat.freq === "WEEKLY" && repeat.weekdays?.length) {
    parts.push(`BYDAY=${[...repeat.weekdays].sort((a, b) => a - b).map((d) => BYDAY[d]).join(",")}`);
  }
  // O último dia vale inteiro; em UTC, 23h59 de São Paulo já é o dia seguinte.
  if (repeat.until) parts.push(`UNTIL=${compactDay(addDays(repeat.until, 1))}T025959Z`);
  return parts.join(";");
}

export function buildIcs(events: IcsEvent[], now: Date = new Date()): string {
  const stamp = utc(now.toISOString());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aurevo//Agenda//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Aurevo",
  ];
  for (const event of events) {
    lines.push("BEGIN:VEVENT", `UID:${event.id}@aurevo`, `DTSTAMP:${stamp}`);
    if (event.timed) {
      lines.push(`DTSTART:${utc(event.dueAt)}`, `DTEND:${utc(new Date(Date.parse(event.dueAt) + 30 * 60_000).toISOString())}`);
    } else {
      const day = todayInSaoPaulo(new Date(event.dueAt));
      lines.push(`DTSTART;VALUE=DATE:${compactDay(day)}`, `DTEND;VALUE=DATE:${compactDay(addDays(day, 1))}`);
    }
    if (event.repeat) lines.push(`RRULE:${rrule(event.repeat)}`);
    lines.push(`SUMMARY:${escapeIcsText(event.title)}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

// ---------- Importar ----------

export interface ImportedEvent {
  uid: string;
  title: string;
  /** AAAA-MM-DD, em São Paulo. */
  day: string;
  /** HH:MM, em São Paulo; ausente num evento de dia inteiro. */
  time?: string;
  /** A regra, quando a Aurevo consegue repetir igual. */
  repeat?: RepeatRule;
  /** O evento repete de um jeito que a Aurevo não reproduz: entra só a primeira vez. */
  simplified: boolean;
}

export const MAX_ICS_BYTES = 1_000_000;
export const MAX_ICS_EVENTS = 200;

/** Desdobra as linhas de continuação e separa por linha. */
function unfold(text: string): string[] {
  return text.replace(/\r\n|\r/g, "\n").replace(/\n[ \t]/g, "").split("\n").filter(Boolean);
}

function unescapeIcsText(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (char !== "\\" || i === text.length - 1) {
      out += char;
      continue;
    }
    const next = text[++i]!;
    out += next === "n" || next === "N" ? "\n" : next;
  }
  return out;
}

interface Property {
  name: string;
  params: Record<string, string>;
  value: string;
}

function property(line: string): Property | null {
  // O nome e os parâmetros vêm antes do primeiro ":" fora de aspas.
  let quoted = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === ":" && !quoted) {
      colon = i;
      break;
    }
  }
  if (colon < 1) return null;
  const [name, ...rest] = line.slice(0, colon).split(";");
  const params: Record<string, string> = {};
  for (const part of rest) {
    const eq = part.indexOf("=");
    if (eq > 0) params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replaceAll('"', "");
  }
  return { name: name!.toUpperCase(), params, value: line.slice(colon + 1) };
}

/** Datas "20261203", "20261203T093000" ou "…Z". Devolve o dia e a hora em São Paulo. */
function parseWhen(prop: Property): { day: string; time?: string } | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(prop.value.trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, , z] = match;
  const day = `${y}-${mo}-${d}`;
  if (!dueAtFromDay(day)) return null;
  if (h === undefined || prop.params.VALUE === "DATE") return { day };
  if (z) {
    // Em UTC: leva para o horário de São Paulo.
    const instant = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi)));
    const iso = instant.toISOString();
    return { day: todayInSaoPaulo(instant), time: timeInSaoPaulo(iso) };
  }
  // Com fuso ou sem (horário local), vale o relógio como está escrito.
  return { day, time: `${h}:${mi}` };
}

function parseRule(value: string): { rule?: RepeatRule; simplified: boolean } {
  const parts = Object.fromEntries(
    value.split(";").map((p) => {
      const eq = p.indexOf("=");
      return [p.slice(0, eq).toUpperCase(), p.slice(eq + 1)];
    }),
  ) as Record<string, string>;
  const known = new Set(["FREQ", "INTERVAL", "BYDAY", "UNTIL", "WKST"]);
  const freq = ({ DAILY: "daily", WEEKLY: "weekly", MONTHLY: "monthly" } as Record<string, TaskRepeat>)[parts.FREQ ?? ""];
  const extras = Object.keys(parts).some((key) => !known.has(key));
  if (!freq || extras || parts.COUNT !== undefined) return { simplified: true };
  const every = parts.INTERVAL ? Number(parts.INTERVAL) : 1;
  if (!Number.isInteger(every) || every < 1 || every > 99) return { simplified: true };
  const rule: RepeatRule = { repeat: freq };
  if (every > 1) rule.every = every;
  if (parts.BYDAY) {
    // "2MO" (a segunda segunda-feira do mês) não existe na Aurevo.
    const days = parts.BYDAY.split(",").map((d) => BYDAY.indexOf(d));
    if (freq !== "weekly" || days.some((d) => d < 0)) return { simplified: true };
    rule.weekdays = days;
  }
  if (parts.UNTIL) {
    const until = parseWhen({ name: "UNTIL", params: {}, value: parts.UNTIL });
    if (!until) return { simplified: true };
    rule.until = until.day;
  }
  return { rule, simplified: false };
}

/**
 * Lê os compromissos de um arquivo .ics. Ignora o que não é compromisso (tarefas, alarmes) e o que
 * está sem título ou data; devolve no máximo `MAX_ICS_EVENTS`.
 */
export function parseIcs(text: string): { events: ImportedEvent[]; skipped: number; truncated: boolean } {
  const events: ImportedEvent[] = [];
  let skipped = 0;
  let truncated = false;
  let current: Property[] | null = null;
  let depth = 0;
  for (const line of unfold(text.slice(0, MAX_ICS_BYTES))) {
    const prop = property(line);
    if (!prop) continue;
    if (prop.name === "BEGIN") {
      if (prop.value.toUpperCase() === "VEVENT" && !current) current = [];
      else if (current) depth++;
      continue;
    }
    if (prop.name === "END") {
      if (current && depth > 0) {
        depth--;
        continue;
      }
      if (current && prop.value.toUpperCase() === "VEVENT") {
        const event = toEvent(current);
        if (!event) skipped++;
        else if (events.length >= MAX_ICS_EVENTS) truncated = true;
        else events.push(event);
        current = null;
      }
      continue;
    }
    // Propriedades de alarmes aninhados (VALARM) não entram.
    if (current && depth === 0) current.push(prop);
  }
  return { events, skipped, truncated };
}

function toEvent(props: Property[]): ImportedEvent | null {
  const get = (name: string) => props.find((p) => p.name === name);
  const summary = get("SUMMARY")?.value;
  const start = get("DTSTART");
  if (!summary || !start) return null;
  const title = unescapeIcsText(summary).replace(/\s+/g, " ").trim().slice(0, 200);
  const when = parseWhen(start);
  if (!title || !when) return null;
  // Um evento cancelado não vira tarefa.
  if (get("STATUS")?.value.toUpperCase() === "CANCELLED") return null;
  const rrule = get("RRULE");
  const parsed = rrule ? parseRule(rrule.value) : { simplified: false as const };
  return {
    uid: get("UID")?.value ?? `${title}-${when.day}`,
    title,
    day: when.day,
    ...(when.time ? { time: when.time } : {}),
    ...(parsed.rule ? { repeat: parsed.rule } : {}),
    simplified: parsed.simplified,
  };
}
