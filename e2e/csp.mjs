// Política de conteúdo com número de uso único: o cabeçalho muda a cada pedido, os scripts levam o número,
// nenhuma página reclama de bloqueio e as telas continuam funcionando.
import { check, run, step } from "./harness.mjs";

await run(3184, async ({ APP, createUser, signedIn }) => {
  const A = await createUser("Teste Politica");
  const a = await signedIn(A);
  const problems = [];
  a.on("console", (m) => /Content Security Policy|Refused to/i.test(m.text()) && problems.push(m.text().slice(0, 160)));
  a.on("pageerror", (e) => problems.push("erro: " + e.message.slice(0, 160)));

  const pages = ["/hoje", "/tarefas", "/habitos", "/dinheiro", "/treinos", "/saude", "/metas", "/casa", "/listas", "/agenda", "/espacos", "/perfil", "/configuracoes", "/busca", "/baixar", "/offline"];
  const policies = new Set();
  for (const path of pages) {
    const response = await a.goto(`${APP}${path}`, { waitUntil: "networkidle" });
    const csp = response.headers()["content-security-policy"] ?? "";
    if (path !== "/offline") {
      const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
      check(Boolean(nonce), `${path}: a política traz o número de uso único`);
      check(!/script-src[^;]*unsafe-inline/.test(csp), `${path}: script sem unsafe-inline`);
      policies.add(nonce);
      const withoutNonce = await a.evaluate(() => [...document.scripts].filter((s) => !s.src && !s.nonce && s.textContent).length);
      check(withoutNonce === 0, `${path}: ${withoutNonce} script(s) em linha sem o número`);
    }
  }
  check(policies.size === pages.length - 1, "cada pedido recebe um número diferente: " + policies.size);
  step("todas as telas levam a política com número de uso único, sem script em linha solto");

  // Telas públicas, sem sessão.
  const guest = await a.context().browser().newContext();
  const g = await guest.newPage();
  g.on("console", (m) => /Content Security Policy|Refused to/i.test(m.text()) && problems.push("visitante: " + m.text().slice(0, 160)));
  g.on("pageerror", (e) => problems.push("visitante erro: " + e.message.slice(0, 160)));
  for (const path of ["/", "/entrar", "/cadastrar", "/planos", "/perguntas", "/o-que-faz", `/l/${"a".repeat(43)}`]) {
    await g.goto(`${APP}${path}`, { waitUntil: "networkidle" });
  }
  // Hidratou: o formulário reage ao que se digita.
  await g.goto(`${APP}/entrar`, { waitUntil: "networkidle" });
  await g.getByLabel("E-mail").fill("x@example.com");
  check((await g.getByLabel("E-mail").inputValue()) === "x@example.com", "campo do login funciona");
  await guest.close();
  check(problems.length === 0, "nenhum bloqueio nem erro: " + JSON.stringify(problems));
  step("telas públicas e logadas abrem sem bloqueio da política");

  // A tela ainda responde: abre o menu de criar.
  await a.goto(`${APP}/hoje`, { waitUntil: "networkidle" });
  await a.getByRole("button", { name: /^(Criar|Novo registro)$/ }).click();
  await a.getByRole("dialog").waitFor();
  step("a hidratação funciona com a política nova");
});
