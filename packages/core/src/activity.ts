/** Histórico do que é compartilhado: junta registros parecidos e os escreve em frases. */
import { todayInSaoPaulo } from "./day";
import { isFixedList } from "./sync";

export type ActivityAction =
  | "created"
  | "shared"
  | "assigned"
  | "done"
  | "reopened"
  | "deleted"
  | "checked";
export type ActivityKind = "task" | "habit" | "list_item" | "bill" | "list";

export interface ActivityRow {
  id: number;
  spaceId: string;
  /** null: quem fez já excluiu a conta. */
  actorId: string | null;
  action: ActivityAction;
  kind: ActivityKind;
  title: string;
  list: string | null;
  targetId: string | null;
  at: string;
}

export interface ActivityGroup extends Omit<ActivityRow, "title"> {
  /** Os nomes, do mais recente para o mais antigo, sem repetir. */
  titles: string[];
}

/** Marcar dez itens no mercado é uma linha só, não dez. */
const TOGETHER_MS = 60 * 60 * 1000;

/** Recebe do mais recente para o mais antigo. */
export function groupActivity(rows: ActivityRow[]): ActivityGroup[] {
  const groups: ActivityGroup[] = [];
  let oldest = 0;
  for (const { title, ...row } of rows) {
    const last = groups.at(-1);
    const same =
      last &&
      (["spaceId", "actorId", "action", "kind", "list", "targetId"] as const).every(
        (key) => last[key] === row[key],
      ) &&
      oldest - Date.parse(row.at) <= TOGETHER_MS &&
      todayInSaoPaulo(new Date(last.at)) === todayInSaoPaulo(new Date(row.at));
    oldest = Date.parse(row.at);
    if (!same) groups.push({ ...row, titles: [title] });
    else if (!last.titles.includes(title)) last.titles.push(title);
  }
  return groups;
}

/** "no Mercado" para onde algo entra; "do Mercado" para de onde sai. */
function place(list: string | null, names: Map<string, string>, leaving: boolean): string {
  if (list && isFixedList(list)) {
    const fixed = {
      market: ["no Mercado", "do Mercado"],
      house: ["em Casa", "de Casa"],
      wishes: ["em Desejos", "de Desejos"],
    }[list];
    return fixed[leaving ? 1 : 0]!;
  }
  const name = names.get(list ?? "");
  return `${leaving ? "da" : "na"} lista${name ? ` “${name}”` : ""}`;
}

const NOUNS: Record<ActivityKind, { one: string; many: string }> = {
  task: { one: "a tarefa", many: "tarefas" },
  habit: { one: "o hábito", many: "hábitos" },
  list_item: { one: "", many: "itens" },
  bill: { one: "a conta", many: "contas" },
  list: { one: "a lista", many: "listas" },
};

const VERBS: Record<ActivityAction, string> = {
  created: "criou",
  shared: "passou a compartilhar",
  assigned: "deixou",
  done: "concluiu",
  reopened: "reabriu",
  deleted: "excluiu",
  checked: "marcou",
};

const SPECIAL: Partial<Record<ActivityKind, Partial<Record<ActivityAction, string>>>> = {
  list_item: { created: "pôs", shared: "pôs", done: "marcou", reopened: "desmarcou", deleted: "tirou" },
  bill: { created: "cadastrou", done: "pagou", reopened: "desfez o pagamento de" },
};

interface Names {
  /** "Você" ou o nome de quem fez. */
  actor: string;
  /** "você" ou o nome de com quem ficou. */
  target?: string | null;
  lists: Map<string, string>;
}

export function describeActivity(group: ActivityGroup, { actor, target, lists }: Names): string {
  const { kind, action, titles } = group;
  const noun = NOUNS[kind];
  const what =
    titles.length === 1
      ? `${noun.one} “${titles[0]}”`.trim()
      : `${titles.length} ${noun.many}`;
  // Criada já para alguém, ou passada depois: o que importa é com quem ficou.
  if (group.targetId && target) return `${actor} deixou ${what} com ${target}`;
  const verb = SPECIAL[kind]?.[action] ?? VERBS[action];
  const where =
    kind === "list_item" ? ` ${place(group.list, lists, action === "deleted")}` : "";
  return `${actor} ${verb} ${what}${where}`;
}
