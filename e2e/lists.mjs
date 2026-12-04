import { admin } from "./test-users.mjs";
import { closeModal, habitModal, itemModal, openModal, taskModal, openTask } from "./modals.mjs";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { chromium } from "playwright-core";

const remote = process.env.APP_URL;
const APP = remote ?? "http://localhost:3129";
const SHOTS = process.env.SHOTS;
const step = (name) => console.log("ok:", name);
const check = (value, message) => {
  if (!value) throw new Error("falhou: " + message);
};
const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);

let server;
async function startServer() {
  if (remote) return;
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3129"], {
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
  const res = await admin("users", { method: "POST", body: JSON.stringify({ email, password, user_metadata: { display_name: name } }) });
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

let browser, page;
const until = async (probe, message) => {
  for (let i = 0; i < 80; i++) {
    if (await probe().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("tempo esgotado: " + message);
};

try {
  await startServer();
  const A = await createUser("Teste Listas A");
  const B = await createUser("Teste Listas B");
  browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge" });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  let question = "";
  page.on("dialog", (d) => { question = d.message(); void d.accept(); });

  const login = async (user) => {
    await page.goto(`${APP}/entrar`);
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(`${APP}/hoje`);
  };
  const items = (title) => rows(
    "select title, data, done_at is not null as done, deleted_at is not null as deleted, to_char(due_at at time zone 'America/Sao_Paulo','YYYY-MM-DD') as due from items where owner_id=$1 and title=$2 order by due_at, created_at",
    [A.id, title]);
  const row = (title) => page.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
  const cachedShells = () => page.evaluate(async () =>
    (await (await caches.open("aurevo-pages-v1")).keys()).map((r) => new URL(r.url).pathname).sort());

  await login(A);
  await page.getByText("Mercado: 0 · Casa: 0 · Desejos: 0").waitFor();
  await until(async () => (await cachedShells()).includes("/listas"), "telas guardadas");
  step("Hoje leva às listas e guarda as duas telas para uso sem rede");

  // ---------- mercado ----------
  await page.getByRole("link", { name: /Listas/ }).click();
  await page.waitForURL(`${APP}/listas`);
  await page.getByText("Lista vazia.").waitFor();
  // O modal fica aberto para anotar vários; "keep" não o fecha. Com erro, ele também continua.
  const addItem = async (name, price, keep = false) => {
    const sheet = await itemModal(page);
    await sheet.getByLabel("Novo item").fill(name);
    if (price !== undefined) await sheet.getByLabel("Preço (opcional)").fill(price);
    await sheet.getByRole("button", { name: "Adicionar", exact: true }).click();
    const saved = sheet.getByText(`Entrou na lista: ${name}`);
    await saved.or(sheet.getByRole("alert")).first().waitFor();
    if (!keep && (await saved.count())) await closeModal(page);
  };
  await addItem("Arroz", "25,90", true);
  await row("Arroz").waitFor();
  check(await page.getByRole("dialog").getByLabel("Novo item").evaluate((el) => el === document.activeElement), "foco volta ao nome");
  await addItem("Café", "abc");
  await page.getByText("Escreva o preço assim").waitFor();
  check((await page.getByRole("dialog").getByLabel("Novo item").inputValue()) === "Café", "não perde o digitado");
  await addItem("Café", "18");
  await addItem("Pão");
  await page.getByText("Faltam 3 itens · R$ 43,90 estimado").waitFor();
  await page.getByText("sem preço: 1").waitFor();
  step("mercado: adiciona, recusa preço inválido e soma o estimado");

  await page.getByRole("button", { name: /Preço de Pão: sem preço/ }).click();
  await page.getByLabel("Novo preço de Pão").fill("9,50");
  await page.getByRole("button", { name: "Salvar preço" }).click();
  await page.getByText("Faltam 3 itens · R$ 53,40 estimado").waitFor();
  await page.getByRole("button", { name: "Marcar: Arroz" }).click();
  await page.getByText("Faltam 2 itens · R$ 27,50 estimado").waitFor();
  await page.getByText("Marcados: R$ 25,90").waitFor();
  await until(async () => (await items("Arroz"))[0]?.done && (await items("Pão"))[0]?.data.price_cents === 950, "gravado");
  step("preço alterado e item marcado chegam ao servidor");

  await page.getByRole("button", { name: /^Casa/ }).click();
  await itemModal(page);
  check((await page.getByLabel("Preço (opcional)").count()) === 0, "casa não tem preço");
  await closeModal(page);
  await addItem("Trocar filtro");
  await row("Trocar filtro").waitFor();
  await page.getByRole("button", { name: /^Desejos/ }).click();
  await addItem("Fone", "300");
  await page.getByText("Falta 1 item · R$ 300,00 estimado").waitFor();
  step("casa sem preço e desejos separados");

  // ---------- sem rede ----------
  await until(async () => (await items("Fone")).length === 1, "tudo enviado");
  await context.setOffline(true);
  await page.reload();
  await page.getByText("Sem conexão").first().waitFor();
  await row("Café").waitFor();
  await addItem("Leite", "6,00");
  await page.getByRole("button", { name: "Marcar: Café" }).click();
  await page.getByRole("button", { name: /Preço de Leite/ }).click();
  await page.getByLabel("Novo preço de Leite").fill("7");
  await page.getByRole("button", { name: "Salvar preço" }).click();
  await page.getByText("4 ações aguardando envio.").waitFor().catch(async () => {
    await page.getByText("3 ações aguardando envio.").waitFor();
  });
  await page.getByText("Faltam 2 itens · R$ 16,50 estimado").waitFor();
  await page.reload();
  await row("Leite").waitFor();
  await page.getByText("Faltam 2 itens · R$ 16,50 estimado").waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/listas-offline.png`, fullPage: true });
  check((await items("Leite")).length === 0, "nada enviado ainda");
  step("sem rede: a lista abre, aceita item, marca, muda preço e sobrevive a recarregar");

  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Hoje", exact: true }).click();
  await page.waitForURL(`${APP}/hoje`);
  await page.getByText("Mercado: 2 · Casa: 1 · Desejos: 1").waitFor();
  await page.getByRole("link", { name: /Listas/ }).click();
  await row("Leite").waitFor();
  step("sem rede: dá para ir de Listas a Hoje e voltar");

  await context.setOffline(false);
  await until(async () => {
    const [leite] = await items("Leite");
    return leite?.data.price_cents === 700 && (await items("Café"))[0].done;
  }, "fila enviada");
  check((await items("Leite")).length === 1, "sem duplicar");
  step("ao reconectar, envia na ordem e sem duplicar");

  await page.getByRole("button", { name: "Limpar marcados (2)" }).click();
  await row("Arroz").waitFor({ state: "detached" });
  await row("Café").waitFor({ state: "detached" });
  await until(async () => (await items("Arroz"))[0].deleted && (await items("Café"))[0].deleted, "limpeza no servidor");
  await row("Pão").waitFor();
  step("limpar marcados mantém o que falta");

  // ---------- tarefas que se repetem ----------
  await page.goto(`${APP}/tarefas`);
  const addTask = async (title, repeat, date) => {
    await (await taskModal(page)).getByLabel("O que precisa fazer").fill(title);
    if (date) await page.getByLabel("Data (opcional)").fill(date);
    await page.getByLabel("Repetir", { exact: true }).selectOption({ label: repeat });
    await page.getByRole("dialog", { name: "Nova tarefa" }).getByRole("button", { name: "Adicionar" }).click();
  };
  await addTask("Tirar o lixo", "Toda semana");
  await row("Tirar o lixo").getByText("Toda semana").waitFor();
  await until(async () => (await items("Tirar o lixo"))[0]?.due === day(0), "repetida sem data começa hoje");

  await page.getByRole("button", { name: "Concluir: Tirar o lixo" }).click();
  await page.getByText("Repetem depois (1)").waitFor();
  await until(async () => (await items("Tirar o lixo")).length === 2, "próxima criada");
  check((await items("Tirar o lixo"))[1].due === day(7), "próxima em 7 dias");
  await page.getByText("1 de 1 feitas").waitFor();
  step("concluir cria a da semana que vem, fora da lista de hoje");

  await page.getByRole("button", { name: "Reabrir: Tirar o lixo" }).click();
  await page.getByText("Repetem depois").waitFor({ state: "detached" });
  await until(async () => (await items("Tirar o lixo")).length === 1, "próxima removida");
  step("reabrir remove a próxima");

  await addTask("Regar plantas", "Todo dia", day(-5));
  await row("Regar plantas").getByText("atrasada").waitFor();
  await until(async () => (await items("Regar plantas")).length === 1, "atrasada gravada");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Concluir: Regar plantas" }).click();
  await page.getByText("Repetem depois (1)").waitFor();
  await page.getByText("Repetem depois (1)").click();
  await page.getByRole("button", { name: "Concluir: Regar plantas" }).click();
  await until(async () => (await page.getByRole("button", { name: "Reabrir: Regar plantas" }).count()) === 2, "duas concluídas sem rede");
  await context.setOffline(false);
  await until(async () => (await items("Regar plantas")).length === 3, "cadeia enviada");
  const chain = await items("Regar plantas");
  check(chain.map((c) => c.due).join() === [day(-5), day(1), day(2)].join(), "datas: " + chain.map((c) => c.due));
  check(chain.map((c) => c.done).join() === "true,true,false", "estados da cadeia");
  check((await page.getByText("Não consegui salvar").count()) === 0, "nada recusado");
  step("sem rede: concluir duas seguidas mantém os mesmos ids e não acumula atrasos");

  await openTask(page, "Tirar o lixo");
  await page.getByRole("button", { name: "Excluir: Tirar o lixo" }).click();
  await page.getByText("Excluída, e a repetição também: Tirar o lixo").waitFor();
  await until(async () => (await items("Tirar o lixo"))[0].deleted, "excluída");
  step("excluir uma repetida avisa que a repetição acaba");
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/hoje-tarefas.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${APP}/listas`);
    await row("Leite").waitFor();
    await page.screenshot({ path: `${SHOTS}/listas-desktop.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${APP}/hoje`);
  }

  // ---------- privacidade e saída ----------
  await page.getByText("Mercado: 2").waitFor();
  await context.clearCookies();
  await login(B);
  await page.getByText("Mercado: 0 · Casa: 0 · Desejos: 0").waitFor();
  await page.goto(`${APP}/listas`);
  await page.getByText("Lista vazia.").waitFor();
  for (const title of ["Leite", "Pão", "Regar plantas"]) {
    check((await page.getByText(title).count()) === 0, "B não vê " + title);
  }
  step("outra conta no mesmo aparelho não vê as listas");

  await page.goto(`${APP}/dinheiro`);
  await page.getByRole("button", { name: "Sair da conta" }).first().click().catch(async () => {
    await page.goto(`${APP}/configuracoes`);
    await page.getByRole("main").getByRole("button", { name: "Sair da conta" }).click();
  });
  await page.waitForURL(`${APP}/entrar`);
  await until(async () => (await cachedShells()).every((p) => p === "/offline"), "telas apagadas");
  step("sair apaga as telas guardadas, inclusive Listas");

  check(pageErrors.length === 0, "erros na página: " + pageErrors.join(" | "));
  console.log("TUDO OK");
} catch (error) {
  console.log(error.message.split("\n").slice(0, 8).join("\n"));
  if (SHOTS && page) await page.screenshot({ path: `${SHOTS}/falha.png`, fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser?.close();
  await stopServer();
  for (const user of users) {
    await db.query("delete from items where owner_id=$1", [user.id]);
    await db.query("delete from spaces where owner_id=$1", [user.id]);
    await admin(`users/${user.id}`, { method: "DELETE" });
  }
  console.table(await rows("select (select count(*)::int from auth.users) usuarios, (select count(*)::int from items) itens"));
  await db.end();
}
