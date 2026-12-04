import { admin } from "./test-users.mjs";
import { closeModal, habitModal, itemModal, openModal, taskModal, openRow, openTask } from "./modals.mjs";
import { cleanup } from "./cleanup.mjs";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { chromium } from "playwright-core";

const remote = process.env.APP_URL;
const APP = remote ?? "http://localhost:3130";
const SHOTS = process.env.SHOTS;
const step = (name) => console.log("ok:", name);
const check = (value, message) => {
  if (!value) throw new Error("falhou: " + message);
};

let server;
async function startServer() {
  if (remote) return;
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3130"], {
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
  const user = { id: (await res.json()).id, email, password, name };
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
const until = async (probe, message) => {
  for (let i = 0; i < 80; i++) {
    if (await probe().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("tempo esgotado: " + message);
};

let browser, current;
const pageErrors = [];
try {
  await startServer();
  const A = await createUser("Teste Casal A");
  const B = await createUser("Teste Casal B");
  const C = await createUser("Teste Casal C");
  browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge" });

  const device = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.questions = [];
    page.on("dialog", (d) => { page.questions.push(d.message()); void d.accept(); });
    return page;
  };
  const submitLogin = async (page, user) => {
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
  };
  const row = (page, title) => page.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
  const item = async (title) => (await rows("select i.owner_id, i.visibility, s.kind, i.done_at is not null as done, i.deleted_at is not null as deleted from items i join spaces s on s.id=i.space_id where i.title=$1", [title]))[0];

  const a = await device();
  current = a;
  await a.goto(`${APP}/entrar`);
  await submitLogin(a, A);
  await a.waitForURL(`${APP}/hoje`);
  await a.goto(`${APP}/tarefas`);
  await a.getByText("Nenhuma tarefa aberta").waitFor();
  check((await a.getByLabel("Quem vê").count()) === 0, "sem casal não há escolha de quem vê");

  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço do Casal" }).click();
  await a.getByRole("button", { name: "Gerar convite" }).click();
  await a.getByRole("button", { name: "Cancelar convite" }).waitFor();
  const code = (await a.locator('p[data-invite="member"]').innerText()).trim();
  check(/^AUR-[A-HJ-NP-Z2-9]{8}$/.test(code), "formato do código: " + code);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/casal-convite.png`, fullPage: true });
  step("cria o espaço e gera o convite");

  const b = await device();
  current = b;
  await b.goto(`${APP}/convite/${code}`);
  await b.waitForURL(`${APP}/entrar`);
  await submitLogin(b, B);
  await b.waitForURL(`${APP}/convite/${code}`);
  await b.getByRole("heading", { name: "Teste Casal A convidou você para um Casal" }).waitFor();
  if (SHOTS) await b.screenshot({ path: `${SHOTS}/casal-aceite.png`, fullPage: true });
  await b.getByRole("button", { name: "Entrar no Casal" }).click();
  await b.waitForURL(`${APP}/espacos`);
  await b.getByText("Você e Teste Casal A").waitFor();
  step("pelo link, sem sessão: entra na conta, volta ao convite e aceita");

  const c = await device();
  current = c;
  await c.goto(`${APP}/entrar`);
  await submitLogin(c, C);
  await c.waitForURL(`${APP}/hoje`);
  await c.goto(`${APP}/convite/${code}`);
  await c.getByText("Este convite não vale mais").waitFor();
  step("convite usado não serve para outra pessoa");

  // ---------- tarefas ----------
  current = a;
  await a.goto(`${APP}/tarefas`);
  const addTask = async (page, title, who) => {
    await (await taskModal(page)).getByLabel("O que precisa fazer").fill(title);
    await page.getByRole("dialog", { name: "Nova tarefa" }).getByLabel("Quem vê").selectOption({ label: who });
    await page.getByRole("dialog", { name: "Nova tarefa" }).getByRole("button", { name: "Adicionar" }).click();
    await row(page, title).waitFor();
  };
  await addTask(a, "Chamar jardineiro", "Casal");
  await addTask(a, "Segredo de A", "Só você");
  check((await (await taskModal(a)).getByLabel("Quem vê").inputValue()) === "couple", "volta para o padrão, o Casal");
  await closeModal(a);
  await until(async () => (await item("Segredo de A"))?.kind === "personal" && (await item("Chamar jardineiro"))?.kind === "couple", "gravadas");
  current = b;
  await b.goto(`${APP}/tarefas`);
  await row(b, "Chamar jardineiro").getByText("por Teste Casal A").waitFor();
  check((await b.getByText("Segredo de A").count()) === 0, "B não vê o privado");
  await openTask(b, "Chamar jardineiro");
  check((await b.getByRole("button", { name: "Excluir: Chamar jardineiro" }).count()) === 0, "B não exclui tarefa de A");
  await b.getByRole("button", { name: "Editar: Chamar jardineiro" }).click();
  await b.getByRole("button", { name: "Cancelar" }).waitFor();
  check((await b.getByRole("button", { name: /Deixar só para você|Compartilhar com/ }).count()) === 0, "B não muda quem vê");
  await b.getByRole("button", { name: "Cancelar" }).click();
  await closeModal(b);
  await b.getByRole("button", { name: "Concluir: Chamar jardineiro" }).click();
  await until(async () => (await item("Chamar jardineiro")).done, "concluída por B");
  current = a;
  await a.reload();
  await a.getByRole("button", { name: "Reabrir: Chamar jardineiro" }).waitFor();
  step("tarefa compartilhada: o outro vê e conclui, e o privado não aparece");

  // ---------- listas ----------
  await a.goto(`${APP}/listas#casal`);
  await a.getByText("Você e Teste Casal B veem estas listas.").waitFor();
  const addItem = async (page, name) => {
    await (await itemModal(page)).getByLabel("Novo item").fill(name);
    await page.getByRole("dialog").getByRole("button", { name: "Adicionar", exact: true }).click();
    await row(page, name).waitFor();
    await closeModal(page);
  };
  await addItem(a, "Leite do casal");
  await until(async () => (await item("Leite do casal"))?.kind === "couple", "item gravado");
  current = b;
  await b.goto(`${APP}/listas#casal`);
  await row(b, "Leite do casal").getByText("por Teste Casal A").waitFor();
  await b.getByRole("button", { name: "Marcar: Leite do casal" }).click();
  await b.getByRole("button", { name: "Limpar marcados (1)" }).click();
  await until(async () => (await item("Leite do casal")).deleted, "B limpa item de A");
  step("lista do casal: o outro marca e limpa");

  await until(async () => (await b.evaluate(async () => (await (await caches.open("aurevo-pages-v1")).keys()).some((r) => r.url.endsWith("/listas")))), "tela guardada");
  await b.context().setOffline(true);
  await b.reload();
  await b.getByRole("button", { name: "Do casal", exact: true }).waitFor();
  await addItem(b, "Pão sem rede");
  check((await item("Pão sem rede")) === undefined, "nada enviado");
  await b.context().setOffline(false);
  await until(async () => (await item("Pão sem rede"))?.kind === "couple", "enviado ao reconectar");
  current = a;
  await a.reload();
  await row(a, "Pão sem rede").waitFor();
  step("lista do casal funciona sem rede e abre direto em Do casal");

  await a.getByRole("button", { name: "Só minhas" }).click();
  await addItem(a, "Presente surpresa");
  await until(async () => (await item("Presente surpresa"))?.visibility === "private", "privado");
  await a.getByRole("button", { name: "Editar: Presente surpresa" }).click();
  await a.getByRole("button", { name: "Compartilhar com o casal: Presente surpresa" }).click();
  await row(a, "Presente surpresa").waitFor({ state: "detached" });
  await until(async () => (await item("Presente surpresa")).kind === "couple", "compartilhado");
  await a.getByRole("button", { name: "Do casal", exact: true }).click();
  await a.getByRole("button", { name: "Editar: Presente surpresa" }).click();
  await a.getByRole("button", { name: "Deixar só para você: Presente surpresa" }).click();
  await row(a, "Presente surpresa").waitFor({ state: "detached" });
  await until(async () => (await item("Presente surpresa")).kind === "personal", "voltou");
  current = b;
  await b.reload();
  await row(b, "Pão sem rede").waitFor();
  check((await b.getByText("Presente surpresa").count()) === 0, "B não vê o que voltou a ser privado");
  step("compartilhar e voltar a ser só seu vale na hora");

  // ---------- despesas e acerto ----------
  const addAccount = async (page, name) => {
    await page.goto(`${APP}/dinheiro`);
    const box = await openModal(page, "Adicionar conta ou cartão");
    await box.getByLabel("Nome").fill(name);
    await box.getByLabel("Saldo de hoje").fill("1.000,00");
    await box.getByRole("button", { name: "Adicionar conta", exact: true }).click();
    await row(page, name).waitFor();
  };
  const launch = async (page, amount, description, couple) => {
    await page.goto(`${APP}/lancar`);
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Valor (R$)").fill(amount);
    await sheet.getByLabel("Categoria").selectOption("Mercado");
    await sheet.getByLabel("Descrição (opcional)").fill(description);
    if (couple) await sheet.getByLabel("Despesa do casal").check();
    await sheet.getByRole("button", { name: "Registrar", exact: true }).click();
    await page.getByText("Lançamento registrado.").waitFor();
  };
  current = a;
  await addAccount(a, "Cofre secreto da A");
  await launch(a, "140", "Compra grande", true);
  await launch(a, "999", "Gasto particular", false);
  current = b;
  await addAccount(b, "Conta da B");
  await launch(b, "40", "Feira do casal", false);
  await b.goto(`${APP}/dinheiro`);
  const details = await openRow(b.getByRole("main"), b, "Feira do casal");
  const toggle = details.getByRole("button", { name: "Despesa do casal: Feira do casal" });
  await toggle.click();
  await until(async () => (await toggle.getAttribute("aria-pressed")) === "true", "marcada");
  await closeModal(b);
  step("lança como despesa do casal e marca uma já lançada");

  await b.goto(`${APP}/espacos`);
  await b.getByText("Você transfere R$ 50,00 para Teste Casal A.").waitFor();
  await b.getByText("Ver despesas do casal (2)").click();
  await b.getByText("Compra grande").waitFor();
  const seen = await b.content();
  check(!seen.includes("Cofre secreto") && !seen.includes("Gasto particular") && !seen.includes("999,00"), "B não recebe conta nem gasto particular de A");
  if (SHOTS) await b.screenshot({ path: `${SHOTS}/casal-acerto.png`, fullPage: true });
  current = a;
  await a.goto(`${APP}/espacos`);
  await a.getByText("Teste Casal B transfere R$ 50,00 para você.").waitFor();
  current = b;
  await b.getByRole("button", { name: "Marcar como acertado" }).click();
  await b.getByText("Nada a acertar.").waitFor();
  check(b.questions.at(-1).includes("por fora"), "avisa que não move dinheiro");
  current = a;
  await a.reload();
  await a.getByText("Nada a acertar.").waitFor();
  step("acerto: os dois veem o mesmo valor, e marcar zera");

  // ---------- excluir a conta ----------
  await a.goto(`${APP}/configuracoes/conta`);
  const remove = a.locator("details").filter({ has: a.getByText("Excluir minha conta") });
  await remove.locator("summary").click();
  await remove.getByLabel("Sua senha, para confirmar").fill("senha-errada");
  await remove.getByRole("button", { name: "Excluir conta para sempre" }).click();
  await remove.getByText("Marque que já guardou uma cópia").waitFor();
  check((await remove.getByRole("link", { name: "Baixar meus dados" }).getAttribute("href")) === "/api/export", "oferece a cópia");
  await remove.getByLabel(/Já guardei uma cópia/).check();
  await remove.getByRole("button", { name: "Excluir conta para sempre" }).click();
  await remove.getByText("Nada foi apagado").waitFor();
  check((await rows("select 1 from auth.users where id=$1", [A.id])).length === 1, "conta continua");
  step("senha errada não apaga nada");

  await remove.getByLabel("Sua senha, para confirmar").fill(A.password);
  await remove.getByRole("button", { name: "Excluir conta para sempre" }).click();
  await a.waitForURL(/\/entrar/);
  await until(async () => (await rows("select 1 from auth.users where id=$1", [A.id])).length === 0, "conta apagada");
  await until(async () => a.evaluate(async () => {
    const pages = await (await caches.open("aurevo-pages-v1")).keys();
    const local = await new Promise((resolve) => {
      const open = indexedDB.open("aurevo", 1);
      open.onsuccess = () => {
        const get = open.result.transaction("state").objectStore("state").get("today");
        get.onsuccess = () => resolve(get.result ?? null);
      };
    });
    return local === null && pages.every((r) => r.url.endsWith("/offline"));
  }), "aparelho limpo");
  const [leftovers] = await rows("select (select count(*) from transactions where owner_id=$1)::int + (select count(*) from accounts where owner_id=$1)::int + (select count(*) from items where owner_id=$1)::int + (select count(*) from profiles where id=$1)::int as n", [A.id]);
  check(leftovers.n === 0, "sobrou dado de A");
  await a.goto(`${APP}/entrar`);
  await submitLogin(a, A);
  await a.getByText("Não consegui entrar").waitFor();
  step("excluir a conta apaga os dados, limpa o aparelho e bloqueia o login");

  current = b;
  await b.goto(`${APP}/espacos`);
  await b.getByText("Falta a outra pessoa entrar.").waitFor();
  await b.getByRole("button", { name: "Gerar convite" }).waitFor();
  await b.goto(`${APP}/listas#casal`);
  await b.reload();
  await row(b, "Pão sem rede").waitFor();
  await b.goto(`${APP}/tarefas`);
  await row(b, "Chamar jardineiro").getByText("por ex-membro").waitFor();
  step("quem ficou vira dono e vê o compartilhado como de um ex-membro");

  await b.goto(`${APP}/espacos`);
  await b.getByRole("button", { name: "Sair do Casal" }).click();
  await b.getByRole("button", { name: "Criar espaço do Casal" }).waitFor();
  check(b.questions.at(-1).includes("serão apagados"), "avisa que o espaço vazio é apagado");
  step("a última pessoa sai e o espaço é apagado");

  check(pageErrors.length === 0, "erros na página: " + pageErrors.join(" | "));
  console.log("TUDO OK");
} catch (error) {
  console.log(error.message.split("\n").slice(0, 8).join("\n"));
  if (SHOTS && current) await current.screenshot({ path: `${SHOTS}/falha.png`, fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser?.close();
  await stopServer();
  await cleanup(db, users);
  await db.end();
}
