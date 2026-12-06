import { SITE } from "@/lib/site";
import { ApiError, bearerToken, callTool, inputSchema, TOOLS } from "@/lib/server/ai-api";

/**
 * API HTTP da Aurevo, com o mesmo token pessoal do MCP. Um jeito simples de usar: POST /api/v1/tools/{ferramenta} com os
 * campos em JSON. Para leitura há atalhos por GET. O contrato completo está em /api/v1/openapi.json.
 */

const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...NO_STORE, ...extra } });

const fail = (error: unknown) => {
  const api = error instanceof ApiError ? error : new ApiError(502, "unavailable", "Não consegui concluir agora.");
  return json({ error: { code: api.code, message: api.message } }, api.status, api.status === 401 ? { "WWW-Authenticate": 'Bearer realm="aurevo"' } : {});
};

/** Atalhos de leitura: caminho -> ferramenta. */
const SHORTCUTS: Record<string, string> = {
  today: "aurevo_today",
  tasks: "aurevo_list_tasks",
  habits: "aurevo_list_habits",
  shopping: "aurevo_list_shopping",
  money: "aurevo_money_summary",
};

function openapi() {
  return {
    openapi: "3.1.0",
    info: {
      title: "API da Aurevo",
      version: "1.0.0",
      description: "Tarefas, hábitos, listas e (só leitura) dinheiro da própria pessoa, com um token pessoal criado em Configurações → Conexões com IA.",
    },
    servers: [{ url: SITE.url }],
    security: [{ bearer: [] }],
    components: { securitySchemes: { bearer: { type: "http", scheme: "bearer", description: "Token pessoal, começa com aur_." } } },
    paths: Object.fromEntries(
      TOOLS.map((tool) => [
        `/api/v1/tools/${tool.name}`,
        {
          post: {
            operationId: tool.name,
            summary: tool.title,
            description: `${tool.description} Alcance exigido: ${tool.scope === "read" ? "ler" : tool.scope === "write" ? "escrever" : "dinheiro"}.`,
            requestBody: { required: Boolean(tool.required?.length), content: { "application/json": { schema: inputSchema(tool) } } },
            responses: {
              "200": { description: "O resultado em JSON." },
              "400": { description: "Campos inválidos." },
              "401": { description: "Token inválido, vencido ou revogado." },
              "403": { description: "O token não tem este alcance." },
              "429": { description: "Mais de 120 chamadas em um minuto." },
            },
          },
        },
      ]),
    ),
  };
}

async function run(request: Request, name: string, input: unknown) {
  const token = bearerToken(request);
  if (!token) return fail(new ApiError(401, "invalid_token", "Faltou o token, ou ele não tem o formato certo."));
  try {
    return json({ data: await callTool(token, name, input) });
  } catch (error) {
    return fail(error);
  }
}

export async function GET(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  const path = (await context.params).path ?? [];
  if (path.length === 0) {
    return json({ name: "API da Aurevo", version: "1.0.0", openapi: `${SITE.url}/api/v1/openapi.json`, mcp: `${SITE.url}/api/mcp`, tools: TOOLS.map((t) => t.name) });
  }
  if (path.join("/") === "openapi.json") return json(openapi());
  const tool = path.length === 1 ? SHORTCUTS[path[0]!] : undefined;
  if (!tool) return json({ error: { code: "not_found", message: "Caminho desconhecido." } }, 404);
  // Os campos vêm da query: ?status=open&limit=20. Números e booleanos são lidos pelo tipo do campo.
  const spec = TOOLS.find((t) => t.name === tool)!;
  const input: Record<string, unknown> = {};
  for (const [key, value] of new URL(request.url).searchParams) {
    const prop = spec.properties[key];
    input[key] = prop?.type === "integer" ? Number(value) : prop?.type === "boolean" ? value === "true" : value;
  }
  return run(request, tool, input);
}

export async function POST(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  const path = (await context.params).path ?? [];
  if (path.length !== 2 || path[0] !== "tools") return json({ error: { code: "not_found", message: "Use POST /api/v1/tools/{ferramenta}." } }, 404);
  let input: unknown;
  try {
    const text = await request.text();
    input = text ? JSON.parse(text) : {};
  } catch {
    return fail(new ApiError(400, "invalid_input", "JSON inválido."));
  }
  return run(request, path[1]!, input);
}
