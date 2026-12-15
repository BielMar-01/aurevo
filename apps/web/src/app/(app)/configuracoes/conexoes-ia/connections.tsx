"use client";

import { Heading } from "@/components/ui";
import { Copy, KeyRound, ShieldCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { createApiToken, revokeApiToken } from "./actions";

export interface TokenRow {
  id: string;
  name: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
}

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const SCOPE_LABEL: Record<string, string> = { read: "Ler", write: "Ler e escrever", money: "Ver o dinheiro" };

function Snippet({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        <button
          type="button"
          className="button-ghost min-h-11"
          onClick={() => void navigator.clipboard?.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
        >
          <Copy aria-hidden className="size-4" /> {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
      <pre className="overflow-x-auto rounded-md bg-surface-300 p-3 text-[0.8125rem] leading-5 whitespace-pre-wrap break-all">{code}</pre>
    </div>
  );
}

function Setup({ siteUrl, token }: { siteUrl: string; token: string }) {
  const mcp = `${siteUrl}/api/mcp`;
  return (
    <>
      <Snippet title="Claude Code" code={`claude mcp add --transport http aurevo ${mcp} --header "Authorization: Bearer ${token}"`} />
      <Snippet
        title="Cursor, Windsurf e outros que aceitam URL"
        code={JSON.stringify({ mcpServers: { aurevo: { url: mcp, headers: { Authorization: `Bearer ${token}` } } } }, null, 2)}
      />
      <Snippet
        title="Claude Desktop (usa o mcp-remote)"
        code={JSON.stringify(
          { mcpServers: { aurevo: { command: "npx", args: ["-y", "mcp-remote", mcp, "--header", "Authorization:${AUREVO_AUTH}"], env: { AUREVO_AUTH: `Bearer ${token}` } } } },
          null,
          2,
        )}
      />
      <Snippet title="API (qualquer programa ou automação)" code={`curl -H "Authorization: Bearer ${token}" ${siteUrl}/api/v1/today`} />
      <p className="mt-3 text-[0.8125rem] text-ink-muted">
        O contrato completo da API está em <a className="font-semibold text-brand underline" href="/api/v1/openapi.json" target="_blank" rel="noreferrer">/api/v1/openapi.json</a>.
        Aplicativos de IA que só aceitam conexão por login (como o site do Claude e o ChatGPT) ainda não funcionam: a conexão por login está nos planos.
      </p>
    </>
  );
}

export function Connections({ rows, siteUrl }: { rows: TokenRow[]; siteUrl: string }) {
  const [created, setCreated] = useState<string>();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [revoked, setRevoked] = useState<Set<string>>(new Set());

  return (
    <>
      <section className="card">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <KeyRound aria-hidden className="size-6" /> Conectar uma IA
        </h2>
        <p className="mt-1 text-ink-muted">
          Crie uma chave e entregue à ferramenta de IA que você usa (Claude, Cursor e outras). Ela passa a ler e organizar, em seu nome,
          o que você permitir: tarefas, hábitos e listas. O dinheiro só se você marcar, e sempre só para ler.
        </p>
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setError("");
            start(async () => {
              const result = await createApiToken(form);
              if (result.error) setError(result.error);
              else setCreated(result.token);
            });
          }}
        >
          <label className="flex flex-col gap-1 font-semibold">
            Nome da conexão
            <input className="field font-normal" name="name" maxLength={60} required placeholder="Ex.: Claude no meu notebook" autoComplete="off" />
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="font-semibold">O que ela pode fazer</legend>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="scope" value="read" className="size-5 accent-brand" /> Só ler (tarefas, hábitos e listas)</label>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="scope" value="write" defaultChecked className="size-5 accent-brand" /> Ler e escrever (criar, concluir, marcar e excluir para a lixeira)</label>
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="scope" value="money" className="size-5 accent-brand" /> Também ver o dinheiro (saldos e lançamentos, só leitura)</label>
          </fieldset>
          <label className="flex flex-col gap-1 font-semibold">
            Vale por
            <select className="field font-normal" name="days" defaultValue="90">
              <option value="30">30 dias</option>
              <option value="90">90 dias</option>
              <option value="365">1 ano</option>
              <option value="0">Sem prazo (revogue quando quiser)</option>
            </select>
          </label>
          <button type="submit" className="button-primary self-start" disabled={pending}>{pending ? "Criando…" : "Criar a chave"}</button>
          {error && <p role="alert" className="text-negative">{error}</p>}
        </form>
      </section>

      {created && (
        <section role="status" className="sticky-note mt-4">
          <Heading level={2}>Sua chave</Heading>
          <p className="font-display text-lg">Copie agora: ela não aparece de novo. Quem tem a chave age como você, nos limites escolhidos.</p>
          <pre className="mt-2 overflow-x-auto rounded-md bg-surface-200 p-3 text-[0.8125rem] break-all whitespace-pre-wrap">{created}</pre>
          <button type="button" className="button-ghost mt-2" onClick={() => void navigator.clipboard?.writeText(created)}>
            <Copy aria-hidden className="size-4" /> Copiar a chave
          </button>
          <Setup siteUrl={siteUrl} token={created} />
        </section>
      )}

      <section aria-labelledby="ativas" className="card mt-4">
        <h2 id="ativas" className="font-display text-2xl font-semibold">Conexões ativas</h2>
        {rows.filter((row) => !revoked.has(row.id)).length === 0 ? (
          <p className="mt-2 text-ink-muted">Nenhuma ainda.</p>
        ) : (
          <ul className="ruled mt-2">
            {rows.filter((row) => !revoked.has(row.id)).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{row.name}</span>
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {row.scopes.map((s) => SCOPE_LABEL[s] ?? s).join(" · ")} · criada em {date.format(new Date(row.createdAt))}
                    {row.expiresAt ? ` · vale até ${date.format(new Date(row.expiresAt))}` : " · sem prazo"}
                    {row.lastUsedAt ? ` · usada em ${date.format(new Date(row.lastUsedAt))}` : " · ainda não usada"}
                  </span>
                </span>
                <button
                  type="button"
                  className="button-ghost shrink-0"
                  disabled={pending}
                  aria-label={`Revogar: ${row.name}`}
                  onClick={() => {
                    if (!window.confirm(`Revogar "${row.name}"? A ferramenta de IA perde o acesso na hora.`)) return;
                    start(async () => {
                      const result = await revokeApiToken(row.id);
                      if (result.error) setError(result.error);
                      else setRevoked((current) => new Set(current).add(row.id));
                    });
                  }}
                >
                  Revogar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="seguranca" className="card mt-4">
        <h2 id="seguranca" className="flex items-center gap-2 font-display text-2xl font-semibold">
          <ShieldCheck aria-hidden className="size-6" /> Como isso é protegido
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
          <li>A chave é guardada só como um código embaralhado (hash): nem nós conseguimos ler a sua.</li>
          <li>Cada chave só alcança a sua conta e só o que você marcou. O dinheiro é sempre só leitura.</li>
          <li>Excluir uma tarefa vai para a lixeira por 30 dias. Tarefas que se repetem e metas de quantidade só pelo app.</li>
          <li>Há um limite de 120 chamadas por minuto por chave, e você revoga quando quiser.</li>
          <li>O texto das suas tarefas e listas chega à IA. Use só em ferramentas de IA em que você confia.</li>
        </ul>
      </section>
    </>
  );
}
