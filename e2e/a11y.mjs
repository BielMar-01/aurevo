// Auditoria automática de acessibilidade (axe-core) nas telas principais, logado e visitante.
import { readFileSync } from "node:fs";
import { run } from "./harness.mjs";

const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");

await run(3186, async ({ APP, createUser, signedIn }) => {
  const A = await createUser("Teste Acessibilidade");
  const a = await signedIn(A);
  if (process.env.DARK) await a.emulateMedia({ colorScheme: "dark" });
  const found = new Map();
  const scan = async (page, path, label) => {
    await page.goto(`${APP}${path}`, { waitUntil: "networkidle" });
    await page.addScriptTag({ content: axe });
    const result = await page.evaluate(async () =>
      // @ts-ignore
      (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ") + " :: " + (n.failureSummary ?? "").split("\n")[1]) })),
    );
    for (const v of result) {
      const key = `${v.id} (${v.impact})`;
      const e = found.get(key) ?? { help: v.help, where: [] };
      e.where.push(`${label}${path} -> ${v.nodes[0]}`);
      found.set(key, e);
    }
    console.log(`${label}${path}: ${result.length} tipo(s) de problema`);
  };
  for (const p of ["/hoje", "/tarefas", "/listas", "/agenda", "/habitos", "/dinheiro", "/treinos", "/treinos/evolucao", "/treinos/programa", "/saude", "/metas", "/casa", "/espacos", "/perfil", "/configuracoes", "/busca", "/listas/compartilhar", "/agenda/assinar", "/baixar"]) await scan(a, p, "logado ");
  const guest = await a.context().browser().newContext();
  const g = await guest.newPage();
  for (const p of ["/", "/entrar", "/cadastrar", "/planos", "/perguntas", "/o-que-faz", "/para-quem-e"]) await scan(g, p, "visitante ");
  await guest.close();
  console.log("\n=== RESUMO ===");
  for (const [key, e] of found) console.log(`${key}: ${e.help}\n   ${[...new Set(e.where)].slice(0, 3).join("\n   ")}`);
  console.log(found.size === 0 ? "ok: nenhuma violação" : `violações distintas: ${found.size}`);
});
