import { admin } from "./test-users.mjs";
import { settle, openRow, closeModal, dialogsLeft } from "./modals.mjs";
import { cleanup } from "./cleanup.mjs";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { chromium } from "playwright-core";

const SUPABASE = process.env.SUPABASE_URL;
const APP = process.env.APP_URL ?? "http://localhost:3128";
const secret = process.env.SB_SECRET;
const SHOTS = process.env.SHOTS;
const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const step = (name) => console.log("ok:", name);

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
  await db.query("insert into money_settings (user_id, free_horizon) values ($1,'month_end')", [user.id]);
  return user;
}
const db = new pg.Client({
  host: process.env.PGHOST, port: 5432, database: "postgres",
  user: process.env.PGUSER, password: process.env.PGPASSWORD, ssl: { rejectUnauthorized: false },
});
await db.connect();

let browser, page;
try {
  const A = await createUser("Teste Dinheiro A");
  const B = await createUser("Teste Dinheiro B");
  browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge" });
  const pageErrors = [];
  const open = async (user) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
    const p = await context.newPage();
    p.setDefaultTimeout(20_000);
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(`${APP}/entrar`);
    await p.getByLabel("E-mail").fill(user.email);
    await p.getByLabel("Senha", { exact: true }).fill(user.password);
    await p.getByRole("button", { name: "Entrar" }).click();
    await p.waitForURL(`${APP}/hoje`);
    await p.goto(`${APP}/dinheiro`);
    return p;
  };
  page = await open(A);

  const section = (title) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  const hero = page.locator("section").filter({ has: page.getByRole("heading", { name: "Dinheiro realmente livre" }) }).locator("p").first();
  const expectFree = async (text) => {
    for (let i = 0; i < 80; i++) {
      if ((await hero.innerText().catch(() => "")) === text) return;
      await page.waitForTimeout(250);
    }
    throw new Error(`dinheiro livre: esperado ${text}, veio ${await hero.innerText()}`);
  };
  // Os formulários abrem em modal.
  const reveal = async (button) => {
    await page.getByRole("button", { name: button, exact: true }).first().click();
    const dialog = page.getByRole("dialog").last();
    await dialog.waitFor();
    return dialog;
  };
  const sheet = () => page.getByRole("dialog").last();
  const payWith = async (scope, title) => {
    await scope.getByRole("button", { name: `Pagar: ${title}`, exact: true }).click();
    await sheet().getByLabel("Pagar com").selectOption({ label: "Banco" });
    await sheet().getByRole("button", { name: "Confirmar pagamento" }).click();
    await sheet().waitFor({ state: "detached" });
  };
  const accept = () => page.once("dialog", (d) => d.accept());

  // ---------- cadastros: o exemplo do documento mestre ----------
  await page.getByText("Cadastre sua primeira conta").waitFor();
  step("sem contas, não mostra número");

  const addAccount = async (name, kind, balance) => {
    const box = await reveal("Adicionar conta ou cartão");
    await box.getByLabel("Nome").fill(name);
    await box.getByLabel("Tipo").selectOption(kind);
    await box.getByLabel("Saldo de hoje").fill(balance);
    await box.getByRole("button", { name: "Adicionar conta" }).click();
    await section("Contas e cartões").getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) }).waitFor();
  };
  await addAccount("Banco", "checking", "5.000,00");
  await expectFree("R$ 5.000,00");
  await addAccount("Cartão", "credit_card", "1.000,00");
  await expectFree("R$ 4.000,00");
  await addAccount("Guardado", "savings", "9.000,00");
  await expectFree("R$ 4.000,00");
  step("saldo e fatura entram; poupança não entra");

  const bills = await reveal("Adicionar conta a pagar");
  await bills.getByLabel("O que é").fill("Contas do mês");
  await bills.getByLabel("Valor (R$)").fill("abc");
  await bills.getByLabel("Vencimento").fill(today);
  await bills.getByRole("button", { name: "Adicionar conta a pagar" }).click();
  await bills.getByText("Escreva o valor assim").waitFor();
  if ((await bills.getByLabel("O que é").inputValue()) !== "Contas do mês") throw new Error("perdeu o que foi digitado");
  await bills.getByLabel("Valor (R$)").fill("1.200,00");
  await bills.getByRole("button", { name: "Adicionar conta a pagar" }).click();
  await expectFree("R$ 2.800,00");
  step("valor inválido avisa sem apagar o formulário; conta a pagar desconta");

  const planning = async () => page.goto(`${APP}/dinheiro/planejamento`);
  await page.goto(`${APP}/configuracoes/dinheiro`);
  const margin = section("Cálculo do dinheiro livre");
  await margin.getByLabel("Margem de segurança mínima").fill("300");
  await margin.getByRole("button", { name: "Salvar cálculo" }).click();
  await margin.getByText("Cálculo salvo.").waitFor();
  for (let i = 0; (await margin.getByLabel("Margem de segurança mínima").inputValue()) !== "300,00"; i++) {
    if (i > 40) throw new Error("margem não ficou no campo");
    await page.waitForTimeout(250);
  }
  await planning();
  const goals = await reveal("Criar meta");
  await goals.getByLabel("Nome da meta").fill("Reserva");
  await goals.getByLabel("Quanto quer juntar").fill("6.000,00");
  await goals.getByLabel("Aporte por mês").fill("500");
  await goals.getByRole("button", { name: "Criar meta" }).click();
  await section("Metas").getByText("Reservado no dinheiro livre neste mês: R$ 500,00.").waitFor();
  const budget = await reveal("Definir orçamento");
  await budget.getByLabel("Categoria do orçamento").selectOption("Compras");
  await budget.getByLabel("Valor por mês").fill("600");
  await budget.getByRole("button", { name: "Salvar orçamento" }).click();
  await section("Orçamento do mês").getByText("ainda previsto R$ 600,00").waitFor();
  await page.goto(`${APP}/dinheiro`);
  await expectFree("R$ 1.400,00");
  step("chega em R$ 1.400,00, o exemplo do documento mestre");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dinheiro-topo.png` });

  // ---------- lançamentos ----------
  const launch = async ({ type, amount, account, to, category, description, debtor, other }) => {
    await page.goto(`${APP}/lancar`);
    if (type) await sheet().getByText(type, { exact: true }).click();
    await sheet().getByLabel("Valor (R$)").fill(amount);
    await sheet().getByLabel(type === "Transferência" ? "De" : "Conta ou cartão", { exact: true }).selectOption({ label: account });
    if (to) await sheet().getByLabel("Para", { exact: true }).selectOption({ label: to });
    if (category) await sheet().getByLabel("Categoria").selectOption(category);
    if (description) await sheet().getByLabel("Descrição (opcional)").fill(description);
    if (debtor) {
      await sheet().getByText("Dividir com alguém").click();
      await sheet().getByLabel("Com quem").fill(debtor);
      await sheet().getByLabel("Parte dessa pessoa").fill(other);
    }
    await sheet().getByRole("button", { name: "Registrar", exact: true }).click();
    await page.getByText("Lançamento registrado.").waitFor();
    await sheet().waitFor({ state: "detached" });
    await page.goto(`${APP}/dinheiro`);
  };

  await launch({ amount: "120", account: "Banco", category: "Mercado", description: "Feira", debtor: "Giovanna", other: "60" });
  await expectFree("R$ 1.280,00");
  await section("Quem me deve").getByText("Giovanna", { exact: true }).waitFor();
  await section("Quem me deve").getByText("A receber: R$ 60,00").waitFor();
  step("gasto dividido: sai inteiro e cria R$ 60 a receber");

  await settle(section("Quem me deve"), page, "Recebi de Giovanna", "Confirmar recebimento");
  await expectFree("R$ 1.340,00");
  await section("Quem me deve").getByText("Ninguém está devendo.").waitFor();
  step("recebi: volta ao dinheiro livre");

  accept();
  await openRow(section("Últimos lançamentos"), page, "Feira");
  await page.getByRole("button", { name: "Desfazer lançamento: Feira" }).click();
  await page.getByText("A parte dividida já foi recebida").waitFor();
  await closeModal(page);
  await expectFree("R$ 1.340,00");
  step("não desfaz gasto cuja parte já foi recebida, e explica");

  await launch({ amount: "50", account: "Cartão", category: "Lazer", description: "Cinema" });
  await expectFree("R$ 1.290,00");
  await launch({ type: "Transferência", amount: "1.050,00", account: "Banco", to: "Cartão" });
  await expectFree("R$ 1.290,00");
  await section("Contas e cartões").getByText("Fatura R$ 0,00").waitFor();
  step("gasto no cartão aumenta a fatura; pagar a fatura não muda o livre");

  await payWith(section("Contas a pagar"), "Contas do mês");
  await section("Contas a pagar").getByText("Nenhuma conta em aberto.").waitFor();
  await expectFree("R$ 1.290,00");
  step("pagar conta registra a saída e não muda o livre");
  if (SHOTS) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: `${SHOTS}/dinheiro-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
  }

  accept();
  await openRow(section("Últimos lançamentos"), page, "Contas do mês");
  await page.getByRole("button", { name: "Desfazer lançamento: Contas do mês" }).click();
  await section("Contas a pagar").getByRole("listitem").filter({ hasText: "Contas do mês" }).waitFor();
  await expectFree("R$ 1.290,00");
  step("desfazer o pagamento reabre a conta");

  await launch({ type: "Receita", amount: "100", account: "Banco", category: "Renda extra" });
  await expectFree("R$ 1.390,00");
  accept();
  await openRow(section("Contas e cartões"), page, "Banco");
  await page.getByRole("button", { name: "Excluir conta: Banco" }).click();
  await page.getByText("tem lançamentos no histórico").waitFor();
  await closeModal(page);
  step("receita soma; conta com histórico não é excluída");

  const owe = await reveal("Anotar quem me deve");
  await owe.getByLabel("Quem").fill("Pedro");
  await owe.getByLabel("Quanto").fill("35");
  await owe.getByRole("button", { name: "Anotar" }).click();
  await section("Quem me deve").getByText("A receber: R$ 35,00").waitFor();
  await expectFree("R$ 1.390,00");
  step("anotação manual não entra no livre antes de receber");

  // ---------- simulador ----------
  const writes = [];
  const track = (r) => r.method() !== "GET" && writes.push(r.url());
  page.on("request", track);
  const sim = await reveal("Posso comprar?");
  await sim.getByLabel("Valor (R$)").fill("3000");
  await sim.getByLabel("Parcelas").selectOption("6");
  await sim.getByText("Cabe neste mês", { exact: true }).waitFor();
  await sim.getByText("R$ 890,00").waitFor();
  await sim.getByLabel("Parcelas").selectOption("1");
  await sim.getByText("Não cabe neste mês").waitFor();
  await sim.getByText("R$ 1.610,00").waitFor();
  page.off("request", track);
  await closeModal(page);
  await expectFree("R$ 1.390,00");
  if (writes.length) throw new Error("simulador enviou dados: " + writes.join(", "));
  step("simulador: parcela cabe, à vista não, e nada é enviado");

  // ---------- contas mensais ----------
  const addBill = async (title, amount, day) => {
    const box = await reveal("Adicionar conta a pagar");
    await box.getByLabel("O que é").fill(title);
    await box.getByLabel("Valor (R$)").fill(amount);
    await box.getByLabel("Vencimento").fill(day);
    await box.getByLabel("Repetição").selectOption({ label: "Todo mês" });
    await box.getByRole("button", { name: "Adicionar conta a pagar" }).click();
    await section("Contas a pagar").getByRole("listitem").filter({ hasText: title }).waitFor();
  };
  const billRows = (title) => section("Contas a pagar").getByRole("listitem").filter({ hasText: title });

  const previous = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  previous.setUTCMonth(previous.getUTCMonth() - 1);
  await addBill("Academia", "10", previous.toISOString().slice(0, 10));
  await expectFree("R$ 1.370,00");
  await billRows("Academia").getByText("2 vencimentos no período").waitFor();
  step("mensal atrasada conta o mês passado e o atual");

  await openRow(section("Contas a pagar"), page, "Academia");
  await reveal("Editar Academia");
  await sheet().getByLabel("Valor (R$)").fill("20");
  await sheet().getByRole("button", { name: "Salvar alterações" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await expectFree("R$ 1.350,00");
  step("alterar o valor atualiza o cálculo");

  let question = "";
  page.once("dialog", (d) => { question = d.message(); void d.accept(); });
  await openRow(section("Contas a pagar"), page, "Academia");
  await page.getByRole("button", { name: "Excluir conta a pagar: Academia" }).click();
  await expectFree("R$ 1.390,00");
  if (!question.includes("A repetição também acaba")) throw new Error("não avisou sobre a repetição: " + question);
  step("excluir mensal avisa que encerra a repetição");

  await addBill("Internet", "100", today);
  await expectFree("R$ 1.290,00");

  // ---------- Hoje ----------
  await page.goto(`${APP}/hoje`);
  await expectFree("R$ 1.290,00");
  await page.getByText("A receber de terceiros: R$ 35,00").waitFor();
  const dueSoon = section("Contas a vencer");
  await dueSoon.getByRole("listitem").filter({ hasText: "Internet" }).waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/hoje-dinheiro.png`, fullPage: true });
  step("Hoje mostra dinheiro livre, a receber e a conta de hoje");

  await payWith(dueSoon, "Internet");
  await page.getByText("Pagamento registrado: Internet.").waitFor();
  await dueSoon.getByRole("listitem").filter({ hasText: "Internet" }).waitFor({ state: "detached" });
  await dueSoon.getByRole("listitem").filter({ hasText: "Contas do mês" }).waitFor();
  await expectFree("R$ 1.290,00");
  step("pagar em Hoje registra e a do mês que vem fica fora dos 7 dias");

  await page.context().setOffline(true);
  await page.getByText("Dinheiro livre e contas precisam de internet.").waitFor();
  if ((await page.getByText("R$ 1.290,00").count()) !== 0) throw new Error("valor continuou na tela sem rede");
  await page.context().setOffline(false);
  await expectFree("R$ 1.290,00");
  const cached = await page.evaluate(async () => {
    const urls = [];
    for (const name of await caches.keys()) {
      for (const r of await (await caches.open(name)).keys()) urls.push(r.url);
    }
    return urls.filter((u) => u.includes("/api/"));
  });
  if (cached.length) throw new Error("API guardada no aparelho: " + cached.join(", "));
  step("sem rede o dinheiro some da tela e não fica no cache");

  await page.goto(`${APP}/dinheiro`);
  await billRows("Internet").getByText(/todo mês/).first().waitFor();
  accept();
  await openRow(section("Últimos lançamentos"), page, "Internet");
  await page.getByRole("button", { name: "Desfazer lançamento: Internet" }).click();
  await billRows("Internet").getByText("vence hoje").waitFor();
  if ((await billRows("Internet").count()) !== 1) throw new Error("desfazer deixou duas contas");
  step("desfazer reabre a mensal e remove a do mês seguinte");
  accept();
  await openRow(section("Contas a pagar"), page, "Internet");
  await page.getByRole("button", { name: "Excluir conta a pagar: Internet" }).click();
  await expectFree("R$ 1.390,00");

  await page.goto(`${APP}/dinheiro/planejamento`);
  const again = await reveal("Definir orçamento");
  await again.getByLabel("Categoria do orçamento").selectOption("Compras");
  await again.getByLabel("Valor por mês").fill("5.000,00");
  await again.getByRole("button", { name: "Salvar orçamento" }).click();
  await page.getByText("Orçamento salvo.").waitFor();
  await page.goto(`${APP}/dinheiro`);
  await expectFree("Faltam R$ 3.010,00");
  step("negativo aparece como quanto falta");

  const other = await open(B);
  await other.getByText("Cadastre sua primeira conta").waitFor();
  for (const secret of ["Banco", "Giovanna", "Pedro", "Contas do mês", "Cinema"]) {
    if ((await other.getByText(secret).count()) !== 0) throw new Error("B vê dado de A: " + secret);
  }
  step("outra conta não vê nada");

  if (pageErrors.length) throw new Error("erros na página: " + pageErrors.join(" | "));
  const totals = await db.query("select (select count(*)::int from transactions where owner_id=$1 and deleted_at is null) ativos, (select coalesce(sum(amount_cents),0)::int from transactions where owner_id=$1 and deleted_at is null and kind='transfer') soma_transferencias", [A.id]);
  console.table(totals.rows);
  console.log("TUDO OK");
} catch (error) {
  console.log(error.message.split("\n").slice(0, 8).join("\n"));
  if (SHOTS && page) await page.screenshot({ path: `${SHOTS}/falha.png`, fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser?.close();
  await cleanup(db, users);
  await db.end();
}
