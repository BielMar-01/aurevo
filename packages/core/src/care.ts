import { parseTags } from "./task-extras";

/**
 * Casa e pets (RN-161): manutenção da casa, cuidados dos bichos e prazos de garantia. Não é um tipo
 * novo de item: cada cuidado é uma tarefa comum (com lembrete, repetição e compartilhamento), marcada
 * com uma etiqueta ("casa", "pet" ou "garantia") para a tela reuni-las.
 */
export const CARE_KINDS = {
  home: { label: "Casa", tag: "casa", subject: "Onde (opcional)" },
  pet: { label: "Pet", tag: "pet", subject: "Nome do bicho" },
  warranty: { label: "Garantia", tag: "garantia", subject: "Produto" },
} as const;
export type CareKind = keyof typeof CARE_KINDS;
export const CARE_KIND_KEYS = Object.keys(CARE_KINDS) as CareKind[];
export const CARE_TAGS: readonly string[] = CARE_KIND_KEYS.map((k) => CARE_KINDS[k].tag);

export interface CareTemplate {
  title: string;
  /** Repete a cada tantos meses (0 = uma vez só). */
  everyMonths: number;
}

export const CARE_TEMPLATES: Record<CareKind, CareTemplate[]> = {
  home: [
    { title: "Trocar o filtro de água", everyMonths: 6 },
    { title: "Limpar o ar-condicionado", everyMonths: 6 },
    { title: "Limpar a caixa d'água", everyMonths: 6 },
    { title: "Dedetização", everyMonths: 12 },
    { title: "Revisar o botijão e a mangueira de gás", everyMonths: 12 },
    { title: "Trocar as pilhas do detector de fumaça", everyMonths: 12 },
  ],
  pet: [
    { title: "Vacina anual", everyMonths: 12 },
    { title: "Vermífugo", everyMonths: 3 },
    { title: "Antipulgas e carrapatos", everyMonths: 1 },
    { title: "Banho e tosa", everyMonths: 1 },
    { title: "Consulta de rotina no veterinário", everyMonths: 12 },
  ],
  warranty: [{ title: "Garantia vence", everyMonths: 0 }],
};

/** Quantos dias antes do vencimento da garantia a tarefa avisa. */
export const WARRANTY_NOTICE_DAYS = 30;
export const MAX_CARE_SUBJECT = 40;

const shift = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const dayLabel = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

export interface CarePlan {
  title: string;
  tags: string[];
  /** Dia da primeira tarefa (YYYY-MM-DD). */
  day: string;
  /** Repetição mensal (a cada `every` meses, se houver); ausente = uma vez só. */
  repeat?: "monthly";
  every?: number;
}

/**
 * Monta a tarefa de um cuidado. Em garantia, `day` é o dia em que ela vence: a tarefa cai 30 dias
 * antes (ou hoje, se faltar menos que isso) e o título diz a data de vencimento.
 */
export function carePlan(
  kind: CareKind,
  template: CareTemplate,
  subject: string,
  day: string,
  today: string,
): CarePlan {
  const who = subject.trim().replace(/\s+/g, " ").slice(0, MAX_CARE_SUBJECT);
  const tags: string[] = [CARE_KINDS[kind].tag];
  if (kind === "pet" && who) tags.push(...parseTags(who).slice(0, 1));
  if (kind === "warranty") {
    const notice = shift(day, -WARRANTY_NOTICE_DAYS);
    return {
      title: `${who ? `Garantia de ${who}` : "Garantia"} vence em ${dayLabel(day)}`,
      tags,
      day: notice < today ? today : notice,
    };
  }
  const title = who ? `${template.title} — ${who}` : template.title;
  const plan: CarePlan = { title: title.slice(0, 100), tags, day };
  if (template.everyMonths >= 1) plan.repeat = "monthly";
  if (template.everyMonths > 1) plan.every = template.everyMonths;
  return plan;
}

/** O cuidado é de qual tipo? Null para uma tarefa comum. */
export function careKindOf(tags: readonly string[] | null | undefined): CareKind | null {
  for (const kind of CARE_KIND_KEYS) if (tags?.some((t) => t === (CARE_KINDS[kind].tag as string))) return kind;
  return null;
}
