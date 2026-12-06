import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hashShareToken } from "@/lib/share-token";
import { supabaseEnv } from "@/lib/supabase/env";

/** O formato do token pessoal: "aur_" e 43 caracteres aleatórios. Só o hash vai para o banco. */
export const AI_TOKEN_PATTERN = /^aur_[A-Za-z0-9_-]{43}$/;
export const hashToken = (token: string) => hashShareToken(token);

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** O token do cabeçalho Authorization: Bearer. Cookies nunca valem aqui. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match && AI_TOKEN_PATTERN.test(match[1]!) ? match[1]! : null;
}

let client: SupabaseClient | null = null;
/** Um cliente sem sessão: quem confere o token e o alcance é o banco, dentro de cada função. */
function anon(): SupabaseClient {
  if (client) return client;
  const env = supabaseEnv();
  if (!env) throw new ApiError(503, "unavailable", "A Aurevo não está disponível neste ambiente.");
  client = createClient(env.url, env.key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

type Scope = "read" | "write" | "money";
type PropType = "string" | "integer" | "boolean";
interface Prop {
  type: PropType;
  description: string;
  enum?: readonly string[];
  /** Data AAAA-MM-DD, horário HH:MM ou identificador. */
  format?: "date" | "time" | "uuid";
  maximum?: number;
}

export interface Tool {
  name: string;
  title: string;
  description: string;
  scope: Scope;
  /** Não muda nada. */
  readOnly: boolean;
  /** Tira algo de vista (vai para a lixeira de 30 dias). */
  destructive?: boolean;
  properties: Record<string, Prop>;
  required?: string[];
  /** Função do banco e como os campos viram parâmetros dela. */
  rpc: string;
  params: Record<string, string>;
}

const LISTS = ["market", "house", "wishes"] as const;
const AREAS = ["personal", "work"] as const;
const TASK_ID: Prop = { type: "string", format: "uuid", description: "O id da tarefa (veja aurevo_list_tasks)." };

export const TOOLS: Tool[] = [
  {
    name: "aurevo_today",
    title: "O dia de hoje",
    description: "Resumo de hoje: tarefas que vencem hoje ou estão atrasadas, quantas já foram feitas e os hábitos do dia.",
    scope: "read",
    readOnly: true,
    properties: {},
    rpc: "ai_today",
    params: {},
  },
  {
    name: "aurevo_list_tasks",
    title: "Listar tarefas",
    description: "Lista tarefas (e subtarefas, com parent_id) da pessoa, com data, área (personal ou work) e se já foram feitas.",
    scope: "read",
    readOnly: true,
    properties: {
      status: { type: "string", enum: ["open", "done", "all"], description: "open (padrão), done ou all." },
      area: { type: "string", enum: AREAS, description: "Só as de uma área: personal ou work." },
      limit: { type: "integer", maximum: 200, description: "Quantas devolver (padrão 50, máximo 200)." },
    },
    rpc: "ai_tasks",
    params: { status: "p_status", area: "p_area", limit: "p_limit" },
  },
  {
    name: "aurevo_create_task",
    title: "Criar tarefa",
    description:
      "Cria uma tarefa só da pessoa. Pode ter data (due_date), horário (time, só com data), área e ser subtarefa de outra (parent_task_id).",
    scope: "write",
    readOnly: false,
    properties: {
      title: { type: "string", description: "O nome da tarefa, até 200 letras." },
      due_date: { type: "string", format: "date", description: "Data, AAAA-MM-DD." },
      time: { type: "string", format: "time", description: "Horário, HH:MM. Exige due_date." },
      area: { type: "string", enum: AREAS, description: "personal (padrão) ou work." },
      parent_task_id: { type: "string", format: "uuid", description: "Para criar como subtarefa desta tarefa." },
    },
    required: ["title"],
    rpc: "ai_create_task",
    params: { title: "p_title", due_date: "p_due", time: "p_time", area: "p_area", parent_task_id: "p_parent" },
  },
  {
    name: "aurevo_complete_task",
    title: "Concluir ou reabrir tarefa",
    description: "Marca uma tarefa como feita (done=true, padrão) ou a reabre (done=false). Tarefas que se repetem só pelo app.",
    scope: "write",
    readOnly: false,
    properties: { task_id: TASK_ID, done: { type: "boolean", description: "true conclui (padrão); false reabre." } },
    required: ["task_id"],
    rpc: "ai_set_task_done",
    params: { task_id: "p_id", done: "p_done" },
  },
  {
    name: "aurevo_reschedule_task",
    title: "Mudar a data de uma tarefa",
    description: "Muda a data de uma tarefa aberta, mantendo o horário se ela tiver um.",
    scope: "write",
    readOnly: false,
    properties: { task_id: TASK_ID, due_date: { type: "string", format: "date", description: "A nova data, AAAA-MM-DD." } },
    required: ["task_id", "due_date"],
    rpc: "ai_reschedule_task",
    params: { task_id: "p_id", due_date: "p_due" },
  },
  {
    name: "aurevo_delete_task",
    title: "Excluir tarefa",
    description: "Exclui uma tarefa criada pela pessoa. Ela vai para a lixeira por 30 dias e dá para restaurar pelo app.",
    scope: "write",
    readOnly: false,
    destructive: true,
    properties: { task_id: TASK_ID },
    required: ["task_id"],
    rpc: "ai_delete_task",
    params: { task_id: "p_id" },
  },
  {
    name: "aurevo_list_habits",
    title: "Listar hábitos",
    description: "Lista os hábitos com os dias combinados, se já foi marcado hoje e quantos dias foram marcados nos últimos 7.",
    scope: "read",
    readOnly: true,
    properties: {},
    rpc: "ai_habits",
    params: {},
  },
  {
    name: "aurevo_check_habit",
    title: "Marcar hábito",
    description: "Marca (ou desmarca) um hábito num dia, hoje por padrão. Não vale para hábitos com meta de quantidade nem para dias futuros.",
    scope: "write",
    readOnly: false,
    properties: {
      habit_id: { type: "string", format: "uuid", description: "O id do hábito (veja aurevo_list_habits)." },
      day: { type: "string", format: "date", description: "O dia, AAAA-MM-DD. Hoje se vazio; até 60 dias atrás." },
      done: { type: "boolean", description: "true marca (padrão); false desmarca." },
    },
    required: ["habit_id"],
    rpc: "ai_check_habit",
    params: { habit_id: "p_id", day: "p_day", done: "p_done" },
  },
  {
    name: "aurevo_list_shopping",
    title: "Ver uma lista",
    description: "Itens de uma lista fixa: market (mercado), house (casa) ou wishes (desejos).",
    scope: "read",
    readOnly: true,
    properties: {
      list: { type: "string", enum: LISTS, description: "market (padrão), house ou wishes." },
      include_done: { type: "boolean", description: "Inclui os itens já marcados. Padrão: não." },
    },
    rpc: "ai_list_items",
    params: { list: "p_list", include_done: "p_include_done" },
  },
  {
    name: "aurevo_add_list_item",
    title: "Adicionar item a uma lista",
    description: "Põe um item numa lista (market, house ou wishes), só da pessoa, com quantidade opcional.",
    scope: "write",
    readOnly: false,
    properties: {
      list: { type: "string", enum: LISTS, description: "market, house ou wishes." },
      title: { type: "string", description: "O item, até 200 letras." },
      quantity: { type: "string", description: "Quantidade, como '2 kg' (até 20 letras)." },
    },
    required: ["list", "title"],
    rpc: "ai_add_list_item",
    params: { list: "p_list", title: "p_title", quantity: "p_quantity" },
  },
  {
    name: "aurevo_check_list_item",
    title: "Marcar item de lista",
    description: "Marca (comprado) ou desmarca um item de lista.",
    scope: "write",
    readOnly: false,
    properties: {
      item_id: { type: "string", format: "uuid", description: "O id do item (veja aurevo_list_shopping)." },
      done: { type: "boolean", description: "true marca (padrão); false desmarca." },
    },
    required: ["item_id"],
    rpc: "ai_check_list_item",
    params: { item_id: "p_id", done: "p_done" },
  },
  {
    name: "aurevo_money_summary",
    title: "Resumo do dinheiro (só leitura)",
    description:
      "Saldos das contas, contas e receitas dos próximos 14 dias e os 15 últimos lançamentos. Só leitura: nada de dinheiro é criado nem mudado por aqui. Exige o alcance de dinheiro.",
    scope: "money",
    readOnly: true,
    properties: {},
    rpc: "ai_money",
    params: {},
  },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Confere os campos pedidos e devolve os parâmetros da função do banco. Nada de campo desconhecido. */
export function toParams(tool: Tool, input: unknown): Record<string, unknown> {
  if (input !== undefined && (typeof input !== "object" || input === null || Array.isArray(input))) {
    throw new ApiError(400, "invalid_input", "Os campos precisam ser um objeto.");
  }
  const given = (input ?? {}) as Record<string, unknown>;
  for (const key of Object.keys(given)) {
    if (!(key in tool.properties)) throw new ApiError(400, "invalid_input", `Campo desconhecido: ${key}.`);
  }
  for (const key of tool.required ?? []) {
    if (given[key] === undefined || given[key] === null || given[key] === "") {
      throw new ApiError(400, "invalid_input", `Falta o campo ${key}.`);
    }
  }
  const out: Record<string, unknown> = {};
  for (const [key, prop] of Object.entries(tool.properties)) {
    const value = given[key];
    if (value === undefined || value === null || value === "") continue;
    const bad = (why: string) => new ApiError(400, "invalid_input", `${key}: ${why}.`);
    if (prop.type === "string") {
      if (typeof value !== "string" || value.length > 200) throw bad("texto de até 200 letras");
      if (prop.enum && !prop.enum.includes(value)) throw bad(`use um de ${prop.enum.join(", ")}`);
      if (prop.format === "uuid" && !UUID.test(value)) throw bad("identificador inválido");
      if (prop.format === "date" && (!DATE.test(value) || Number.isNaN(Date.parse(`${value}T12:00:00Z`)))) throw bad("data AAAA-MM-DD");
      if (prop.format === "time" && !TIME.test(value)) throw bad("horário HH:MM");
    } else if (prop.type === "integer") {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > (prop.maximum ?? 1000)) throw bad("número inteiro válido");
    } else if (typeof value !== "boolean") {
      throw bad("true ou false");
    }
    out[tool.params[key]!] = value;
  }
  return out;
}

const KNOWN: Record<string, [number, string]> = {
  invalid_token: [401, "Token inválido, vencido ou revogado."],
  missing_scope: [403, "Este token não tem permissão para isso. Crie outro com o alcance necessário."],
  rate_limited: [429, "Muitas chamadas. Espere um minuto e tente de novo."],
  not_found: [404, "Não encontrei isso na conta."],
  invalid_title: [400, "O nome precisa ter de 1 a 200 letras."],
  invalid_area: [400, "A área é personal ou work."],
  invalid_time: [400, "Horário inválido, ou sem data."],
  invalid_due: [400, "Data inválida."],
  invalid_parent: [400, "A tarefa mãe não existe, não é sua, é uma subtarefa ou se repete."],
  invalid_list: [400, "A lista é market, house ou wishes."],
  invalid_quantity: [400, "A quantidade tem até 20 letras."],
  invalid_status: [400, "O estado é open, done ou all."],
  invalid_day: [400, "Dia inválido: não pode ser futuro nem passar de 60 dias atrás."],
  repeating_task: [409, "Tarefa que se repete só pode ser concluída pelo app."],
  goal_habit: [409, "Hábito com meta de quantidade só pode ser marcado pelo app."],
  "limite de subtarefas": [409, "Esta tarefa já tem 30 subtarefas."],
  subtask_limit: [409, "Esta tarefa já tem 30 subtarefas."],
};

export function mapError(message: string): ApiError {
  for (const [key, [status, text]] of Object.entries(KNOWN)) {
    if (message.includes(key)) return new ApiError(status, key, text);
  }
  return new ApiError(502, "unavailable", "Não consegui concluir agora. Tente de novo.");
}

/** Executa uma ferramenta com o token da pessoa. O alcance e o limite de uso são conferidos pelo banco. */
export async function callTool(token: string, name: string, input: unknown): Promise<unknown> {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new ApiError(404, "unknown_tool", `Ferramenta desconhecida: ${name}.`);
  const params = toParams(tool, input);
  const { data, error } = await anon().rpc(tool.rpc, { p_hash: hashToken(token), ...params });
  if (error) throw mapError(error.message);
  return data;
}

/** Quem é a pessoa do token e o que ele alcança. Lança 401 se o token não vale. */
export async function whoami(token: string): Promise<{ name: string; today: string; scopes: Scope[] }> {
  const { data, error } = await anon().rpc("ai_ping", { p_hash: hashToken(token) });
  if (error) throw mapError(error.message);
  return data as { name: string; today: string; scopes: Scope[] };
}

/** Só as ferramentas que o alcance do token permite (write inclui read). */
export const allowedTools = (scopes: readonly Scope[]) =>
  TOOLS.filter((tool) => scopes.includes(tool.scope) || (tool.scope === "read" && scopes.includes("write")));

/** O JSON Schema dos campos de uma ferramenta. */
export function inputSchema(tool: Tool) {
  return {
    type: "object",
    additionalProperties: false,
    properties: Object.fromEntries(
      Object.entries(tool.properties).map(([key, prop]) => [
        key,
        {
          type: prop.type,
          description: prop.description,
          ...(prop.enum ? { enum: prop.enum } : {}),
          ...(prop.format === "date" ? { format: "date" } : prop.format === "uuid" ? { format: "uuid" } : {}),
          ...(prop.format === "time" ? { pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" } : {}),
          ...(prop.maximum ? { minimum: 1, maximum: prop.maximum } : {}),
        },
      ]),
    ),
    ...(tool.required?.length ? { required: tool.required } : {}),
  };
}
