/** Diário e reflexão do devocional: um texto por pessoa, por dia e por tipo (RN-216). */
export const JOURNAL_KINDS = ["diary", "devotional"] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

/** O tamanho máximo de um texto; o banco recusa mais que isto. */
export const JOURNAL_MAX = 8000;

/** O texto como vai para o banco: sem espaços nas pontas e sem passar do limite. Vazio apaga o dia. */
export const cleanJournal = (body: string) => body.trim().slice(0, JOURNAL_MAX);

/** A chave do rascunho guardado no aparelho enquanto a fila não envia. */
export const journalKey = (kind: JournalKind, day: string) => `aurevo-journal:${kind}:${day}`;
