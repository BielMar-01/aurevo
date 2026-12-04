import { habitModal, taskModal } from "./modals.mjs";
import { admin } from "./test-users.mjs";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { chromium } from "playwright-core";

const SUPABASE = process.env.SUPABASE_URL;
const remote = process.env.APP_URL;
const APP = remote ?? "http://localhost:3127";
const secret = process.env.SB_SECRET;
const SHOTS = process.env.SHOTS;
const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const step = (name) => console.log("ok:", name);
const check = (value, message) => {
  if (!value) throw new Error("falhou: " + message);
};

// ---------- servidor local que pode ser derrubado de verdade ----------
let server;
async function startServer() {
  if (remote) return;
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3127"], {
    cwd: "C:/Projetos/aurevo/apps/web", stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    try { await fetch(`${APP}/entrar`); return; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  throw new Error("servidor não subiu");
}
async function stopServer() {
  if (!server) return;
  const closed = new Promise((r) => server.once("exit", r));
  server.kill();
  await closed;
  server = undefined;
}

const users = [];
async function createUser(name) {
  const email = `teste-e2e-${randomBytes(4).toString("hex")}@example.com`;
  const password = `Aa1!${randomBytes(12).toString("base64url")}`;
  const res = await admin("users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { display_name: name } }) });
  if (!res.ok) throw new Error(`criar usuário: ${res.status}`);
  const user = { id: (await res.json()).id, email, password };
  users.push(user);
  // Os roteiros não passam pela recepção.
  await db.query("update profiles set welcomed_at = now(), checklist_hidden = true where id = $1", [user.id]);
  return user;
}

const db = new pg.Client({
  host: process.env.PGHOST, port: 5432, database: "postgres",
  user: process.env.PGUSER, password: process.env.PGPASSWORD, ssl: { rejectUnauthorized: false },
});
await db.connect();
const rows = async (sql, params) => (await db.query(sql, params)).rows;

let browser;
try {
  await startServer();
  const A = await createUser("Teste Offline A");
  const B = await createUser("Teste Offline B");
  browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge" });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  const login = async (user) => {
    await page.goto(`${APP}/entrar`);
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(`${APP}/hoje`);
  };
  const form = (label) => page.locator("form").filter({ has: page.getByLabel(label) });
  // Troca de tela pelo menu, como a pessoa faz: vale também sem rede.
  const openScreen = async (name, path) => {
    if (new URL(page.url()).pathname === path) return;
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name, exact: true }).click();
    await page.waitForURL(`${APP}${path}`);
  };
  const add = async (kind, title) => {
    const habit = kind === "Novo hábito";
    await openScreen(habit ? "Hábitos" : "Tarefas", habit ? "/habitos" : "/tarefas");
    const sheet = habit ? await habitModal(page) : await taskModal(page);
    await sheet.getByLabel(habit ? "Nome do hábito" : "O que precisa fazer").fill(title);
    await sheet.getByRole("button", { name: "Adicionar", exact: true }).click();
    await sheet.waitFor({ state: "detached" });
    await page.getByText(title, { exact: true }).waitFor();
  };
  const local = () => page.evaluate(() => new Promise((resolve) => {
    const open = indexedDB.open("aurevo", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("state");
    open.onsuccess = () => {
      const get = open.result.transaction("state").objectStore("state").get("today");
      get.onsuccess = () => { open.result.close(); resolve(get.result ?? null); };
    };
  }));
  const until = async (fn, what) => {
    for (let i = 0; i < 100; i++) { if (await fn()) return; await page.waitForTimeout(200); }
    throw new Error("tempo esgotado: " + what);
  };
  const hasShell = () => page.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/hoje")));
  const goOffline = async () => { await context.setOffline(true); await stopServer(); };
  const goOnline = async () => { await startServer(); await context.setOffline(false); };

  // ---------- 1. online ----------
  await login(A);
  await page.getByText("Nada para hoje.").waitFor();
  await add("Nova tarefa", "Criada online");
  await add("Novo hábito", "Hábito antigo");
  await until(async () => (await local())?.queue.length === 0, "fila vazia online");
  check((await rows("select count(*)::int n from items where owner_id=$1", [A.id]))[0].n === 2, "itens gravados online");
  check((await page.getByText("Aguardando envio").count()) === 0, "sem selo online");
  await until(hasShell, "tela salva para uso offline");
  step("online: grava no servidor e salva a tela para uso sem rede");

  // ---------- 2. sem rede ----------
  await goOffline();
  await page.getByText("Sem conexão. Você pode continuar").waitFor();
  await add("Nova tarefa", "Criada sem rede");
  await page.getByRole("button", { name: "Concluir: Criada online" }).click();
  await until(async () => (await page.getByText("Aguardando envio", { exact: true }).count()) === 2, "duas tarefas com selo");
  await add("Novo hábito", "Hábito novo");
  await page.getByRole("button", { name: "Marcar hoje: Hábito novo" }).click();
  await page.getByText("Feito hoje · 1 dia seguido").waitFor();
  await page.getByText("4 ações aguardando envio.").waitFor();
  check((await page.getByText("Aguardando envio", { exact: true }).count()) === 1, "um hábito com selo");
  step("sem rede: cria, conclui e marca; fila com 4 ações");

  await page.reload();
  await page.getByText("4 ações aguardando envio.").waitFor();
  await page.getByText("Feito hoje · 1 dia seguido").waitFor();
  await openScreen("Tarefas", "/tarefas");
  await page.getByText("Criada sem rede", { exact: true }).waitFor();
  await openScreen("Hoje", "/hoje");
  await page.getByText("Criada sem rede", { exact: true }).waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/offline.png`, fullPage: true });
  step("recarregar sem rede abre o app com os dados e a fila");

  await page.getByRole("link", { name: "Dinheiro" }).click();
  await page.getByText("Esta tela precisa de internet").waitFor();
  await page.getByRole("link", { name: "Ir para Hoje" }).click();
  await page.getByText("Criada sem rede", { exact: true }).waitFor();
  step("outra tela sem rede mostra o aviso e volta para Hoje");

  // ---------- 3. reconexão ----------
  await goOnline();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.getByText("4 ações enviadas.").waitFor({ timeout: 40_000 });
  check((await local()).queue.length === 0, "fila vazia após reconectar");
  check((await page.getByText("Aguardando envio").count()) === 0, "selos somem");
  const saved = await rows("select title, done_at is not null feito, (select count(*)::int from habit_checks h where h.item_id=i.id) dias from items i where owner_id=$1 order by title", [A.id]);
  console.table(saved);
  check(saved.length === 4, "quatro itens no servidor");
  check(saved.find((r) => r.title === "Criada online").feito, "conclusão enviada");
  check(saved.find((r) => r.title === "Hábito novo").dias === 1, "dia do hábito enviado");
  step("reconectar envia a fila em ordem");

  // ---------- 4. reenvio e proteções da API ----------
  const send = (userId, operations) => page.evaluate(async (body) => {
    const r = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  }, { userId, operations });
  const itemId = randomUUID();
  const batch = [
    { id: randomUUID(), itemId, type: "create", kind: "habit", title: "Reenviado", dueAt: null, createdAt: new Date().toISOString() },
    { id: randomUUID(), itemId, type: "setCheck", day: today, checked: true },
  ];
  for (let i = 0; i < 2; i++) {
    const r = await send(A.id, batch);
    check(r.status === 200 && r.body.results.every((x) => x.status === "applied"), "lote aceito");
  }
  check((await rows("select (select count(*)::int from items where id=$1) i, (select count(*)::int from habit_checks where item_id=$1) c", [itemId]))[0].i === 1, "item não duplica");
  check((await rows("select count(*)::int c from habit_checks where item_id=$1", [itemId]))[0].c === 1, "dia não duplica");
  step("o mesmo lote enviado duas vezes não duplica");

  const mixed = await send(A.id, [
    { id: randomUUID(), itemId, type: "setCheck", day: "2099-01-01", checked: true },
    { id: randomUUID(), itemId: randomUUID(), type: "delete", deletedAt: new Date().toISOString() },
    { id: randomUUID(), itemId, type: "inventado" },
    { id: randomUUID(), itemId, type: "setCheck", day: today, checked: false },
  ]);
  check(mixed.body.results.map((r) => r.status).join() === "rejected,rejected,rejected,applied", "inválidas não travam a fila: " + JSON.stringify(mixed.body));
  check((await send(B.id, batch)).status === 409, "fila de outra conta é recusada");
  const foreign = await fetch(`${APP}/api/sync`, { method: "POST", headers: { "content-type": "application/json", origin: "https://outro.example" }, body: JSON.stringify({ userId: A.id, operations: [] }) });
  check(foreign.status === 403, "outra origem recusada");
  check((await fetch(`${APP}/api/today`)).status === 401, "sem sessão: 401");
  step("API recusa operações inválidas, outra conta, outra origem e acesso sem sessão");

  // ---------- 5. conflito: item excluído em outro aparelho ----------
  await page.reload();
  await page.getByRole("button", { name: "Marcar hoje: Hábito antigo" }).waitFor();
  await goOffline();
  await page.getByRole("button", { name: "Marcar hoje: Hábito antigo" }).click();
  await db.query("begin");
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: A.id, role: "authenticated" })]);
  await db.query("update items set deleted_at=now() where owner_id=$1 and title='Hábito antigo'", [A.id]);
  await db.query("commit");
  await goOnline();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.getByText("Não consegui salvar: Hábito antigo.").waitFor({ timeout: 40_000 });
  await page.getByRole("button", { name: "Entendi" }).click();
  await page.getByText("Não consegui salvar").waitFor({ state: "detached" });
  step("o que o servidor recusa é avisado, não some em silêncio");

  // ---------- 6. sair com ações pendentes ----------
  await page.route("**/api/sync", (route) => route.abort());
  await add("Nova tarefa", "Pendente na saída");
  await page.getByRole("link", { name: "Configurações", exact: true }).first().click();
  await page.getByRole("main").getByRole("button", { name: "Sair da conta" }).waitFor();
  let asked = "";
  page.once("dialog", (d) => { asked = d.message(); d.dismiss(); });
  await page.getByRole("main").getByRole("button", { name: "Sair da conta" }).click();
  await until(() => asked, "pergunta antes de sair");
  check(asked.includes("1") && (await local()).queue.length === 1, "cancelar mantém a fila");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("main").getByRole("button", { name: "Sair da conta" }).click();
  await page.waitForURL(`${APP}/entrar`);
  check((await local()) === null, "dados locais apagados");
  check(!(await hasShell()), "tela salva apagada");
  await page.unroute("**/api/sync");
  step("sair avisa sobre pendências e apaga dados e tela do aparelho");

  // ---------- 7. troca de conta no mesmo aparelho, com a sessão vencida ----------
  await login(A);
  await page.getByText("Criada sem rede", { exact: true }).waitFor();
  await page.route("**/api/sync", (route) => route.abort());
  await add("Nova tarefa", "Segredo de A");
  await context.clearCookies();
  await page.unroute("**/api/sync");
  await login(B);
  await page.getByText("Nada para hoje.").waitFor();
  check((await page.getByText("Segredo de A").count()) === 0 && (await page.getByText("Criada sem rede").count()) === 0, "B não vê dados de A");
  await until(async () => (await local())?.userId === B.id, "dados de B");
  check((await rows("select count(*)::int n from items where title='Segredo de A'"))[0].n === 0, "fila de A não foi enviada");
  check((await rows("select count(*)::int n from items where owner_id=$1", [B.id]))[0].n === 0, "nada gravado em B");
  await until(hasShell, "tela de B salva de novo");
  step("outra conta no mesmo aparelho não vê nem envia nada da anterior");

  check(pageErrors.length === 0, "erros na página: " + pageErrors.join(" | "));
  console.log("TUDO OK");
} catch (error) {
  console.log(error.message.split("\n").slice(0, 6).join("\n"));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await stopServer();
  for (const user of users) {
    await db.query("delete from items where owner_id=$1", [user.id]);
    await db.query("delete from spaces where owner_id=$1", [user.id]);
    await admin(`users/${user.id}`, { method: "DELETE" });
  }
  console.table(await rows("select (select count(*)::int from auth.users) usuarios, (select count(*)::int from items) itens, (select count(*)::int from habit_checks) marcacoes"));
  await db.end();
}
