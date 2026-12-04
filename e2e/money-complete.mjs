import { readFileSync } from "node:fs";
import { closeModal, entrySheet, settle, openRow, dialogsLeft } from "./modals.mjs";
import { check, reveal, run, section, SHOTS, step, until } from "./harness.mjs";

const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const monthStart = (offset) => {
  const d = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 10);
};
const previousDay = (day) => `${monthStart(-1).slice(0, 8)}${day}`;

await run(3131, async ({ APP, rows, createUser, signedIn, state }) => {
  const A = await createUser("Teste Completo A");
  const B = await createUser("Teste Completo B");
  const page = await signedIn(A);
  const go = (path) => page.goto(`${APP}${path}`);
  const hero = page.locator("section").filter({ has: page.getByRole("heading", { name: "Dinheiro realmente livre" }) }).locator("p").first();
  const expectFree = async (text) => {
    await until(async () => (await hero.innerText()) === text, `livre ${text}, veio ${await hero.innerText().catch(() => "?")}`);
  };
  const alerts = page.getByRole("region", { name: "Alertas" });
  const row = (scope, text) => scope.getByRole("listitem").filter({ hasText: text }).first();

  // ---------- cartão ----------
  await go("/dinheiro");
  const addAccount = async (name, kind, balance, card) => {
    const box = await reveal(page, page, "Adicionar conta ou cartão");
    await box.getByLabel("Nome").fill(name);
    await box.getByLabel("Tipo").selectOption(kind);
    await box.getByLabel("Saldo de hoje").fill(balance);
    if (card) {
      await box.getByLabel("Dia que fecha").fill("28");
      await box.getByLabel("Dia que vence").fill("10");
      await box.getByLabel("Limite (opcional)").fill(card);
    }
    await box.getByRole("button", { name: "Adicionar conta" }).click();
    await row(section(page, "Contas e cartões"), name).waitFor();
  };
  await addAccount("Banco", "checking", "5.000,00");
  await addAccount("Reserva", "savings", "0");
  await addAccount("Roxinho", "credit_card", "0", "1.000,00");
  await expectFree("R$ 5.000,00");

  const launch = async ({ amount, account = "Banco", category, description, installments, day, type }) => {
    await go("/lancar");
    const sheet = entrySheet(page);
    if (type) await sheet.getByText(type, { exact: true }).click();
    await sheet.getByLabel("Valor (R$)").fill(amount);
    await sheet.getByLabel("Conta ou cartão", { exact: true }).selectOption({ label: account });
    if (installments) await sheet.getByLabel("Parcelas").selectOption(installments);
    await sheet.getByLabel("Categoria").selectOption(category);
    if (description) await sheet.getByLabel("Descrição (opcional)").fill(description);
    if (day) await sheet.getByLabel("Data").fill(day);
    await sheet.getByRole("button", { name: "Registrar", exact: true }).click();
    await sheet.waitFor({ state: "detached" });
    await page.getByText("Lançamento registrado.").waitFor();
  };

  await go("/lancar");
  await entrySheet(page).getByLabel("Conta ou cartão", { exact: true }).waitFor();
  check((await entrySheet(page).getByLabel("Parcelas").count()) === 0, "parcelas só no cartão");
  await entrySheet(page).getByLabel("Conta ou cartão", { exact: true }).selectOption({ label: "Roxinho" });
  await entrySheet(page).getByLabel("Parcelas").selectOption("3");
  check((await entrySheet(page).getByText("Dividir com alguém").count()) === 0, "parcelada não se divide");
  await launch({ amount: "900", account: "Roxinho", category: "Lazer", description: "Televisão", installments: "3" });
  await go("/dinheiro");
  await expectFree("R$ 4.700,00");
  const cards = section(page, "Contas e cartões");
  await cards.getByText("Fatura R$ 300,00").waitFor();
  const card = await openRow(cards, page, "Roxinho");
  await card.getByText("Fatura aberta: R$ 300,00").waitFor();
  await card.getByText("Parcelas das próximas faturas: R$ 600,00").waitFor();
  await card.getByText("Limite R$ 1.000,00 · disponível R$ 100,00").waitFor();
  await closeModal(page);
  check((await alerts.count()) === 0, "30% do limite não gera alerta");
  step("parcelado em 3x: só a parcela do mês pesa, e o limite considera o total");

  const edit = await reveal(await openRow(cards, page, "Roxinho"), page, "Editar Roxinho");
  await edit.getByLabel("Limite (opcional)").fill("400,00");
  await edit.getByRole("button", { name: "Salvar conta" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await alerts.getByText("A fatura do Roxinho está em 75% do limite de R$ 400,00.").waitFor();
  step("editar o cartão recalcula e o alerta de limite diz o motivo");

  // ---------- parcelas por mês, edição e exclusão ----------
  await go("/dinheiro/lancamentos");
  await page.getByText("Televisão (1/3)", { exact: true }).waitFor();
  await go(`/dinheiro/lancamentos?mes=${monthStart(1).slice(0, 7)}`);
  await page.getByText("Televisão (2/3)", { exact: true }).waitFor();
  await page.getByText("mês futuro: só há parcelas já assumidas").waitFor();
  const second = await reveal(await openRow(page.getByRole("main"), page, "Televisão (2/3)"), page, "Editar Televisão (2/3)");
  check((await second.getByLabel("Data").count()) === 0 && (await second.getByLabel("Conta ou cartão").count()) === 0, "data e cartão da parcela não mudam");
  await second.getByLabel("Categoria").selectOption("Compras");
  await second.getByLabel("Descrição (opcional)").fill("Televisão da sala");
  await second.getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await page.getByText("Televisão da sala (2/3)", { exact: true }).waitFor();
  const group = await rows("select distinct category, description, count(*) over ()::int n from transactions where owner_id=$1 and installment_group is not null and deleted_at is null group by id, category, description", [A.id]);
  check(group.length === 1 && group[0].category === "Compras" && group[0].n === 3, "as 3 parcelas mudaram juntas");
  step("mês seguinte mostra a parcela; categoria e descrição valem para todas");

  await openRow(page.getByRole("main"), page, "Televisão da sala (2/3)");
  await page.getByRole("button", { name: /Desfazer lançamento: Televisão da sala/ }).click();
  await page.getByText("Nenhum lançamento neste mês.").waitFor();
  check(page.questions.at(-1).includes("As 3 parcelas"), "avisa que desfaz a compra toda");
  await go("/dinheiro");
  await expectFree("R$ 5.000,00");
  await launch({ amount: "900", account: "Roxinho", category: "Compras", description: "Geladeira", installments: "3" });
  step("desfazer uma parcela desfaz a compra inteira");

  await launch({ amount: "100", category: "Mercado", description: "Feira" });
  await go("/dinheiro");
  await expectFree("R$ 4.600,00");
  const recent = section(page, "Últimos lançamentos");
  const fair = await reveal(await openRow(recent, page, "Feira"), page, "Editar Feira");
  await fair.getByLabel("Valor (R$)").fill("150,00");
  await fair.getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await expectFree("R$ 4.550,00");
  step("editar o valor de um gasto atualiza saldo e dinheiro livre");

  // ---------- categorias ----------
  await go("/configuracoes/dinheiro");
  const categories = section(page, "Categorias");
  const expenses = categories.locator("details").filter({ has: page.locator("summary", { hasText: /^De gasto/ }) }).first();
  await expenses.locator("summary").first().click();
  const addCategory = async (name) => {
    const box = await reveal(expenses, page, "Nova categoria de gasto");
    await box.getByLabel("Nome da categoria").fill(name);
    await box.getByRole("button", { name: "Criar categoria" }).click();
    return box;
  };
  await (await addCategory("Pets")).waitFor({ state: "detached" });
  await expenses.getByText("Pets", { exact: true }).waitFor();
  await (await addCategory("pets")).getByText("Essa categoria já existe.").waitFor();
  await closeModal(page);
  await launch({ amount: "40", category: "Pets", description: "Ração" });
  await go("/configuracoes/dinheiro");
  await expenses.locator("summary").first().click();
  const rename = await reveal(expenses, page, "Renomear Pets");
  await rename.getByLabel("Novo nome").fill("Animais");
  await rename.getByRole("button", { name: "Renomear" }).click();
  await expenses.getByText("Animais", { exact: true }).waitFor();
  await until(async () => (await rows("select category from transactions where owner_id=$1 and description='Ração'", [A.id]))[0].category === "Animais", "lançamento renomeado");
  await expenses.getByRole("listitem").filter({ has: page.getByText("Lazer", { exact: true }) }).getByRole("button", { name: "Tirar" }).click();
  await expenses.getByText("Lazer", { exact: true }).waitFor({ state: "detached" });
  await go("/lancar");
  await entrySheet(page).getByLabel("Categoria").waitFor();
  const offered = await entrySheet(page).getByLabel("Categoria").locator("option").allInnerTexts();
  check(offered.includes("Animais") && !offered.includes("Pets") && !offered.includes("Lazer"), "opções: " + offered.join(","));
  step("categorias: criar, recusar repetida, renomear no histórico e tirar das opções");

  // ---------- orçamento e meta ----------
  await go("/dinheiro/planejamento");
  const budget = await reveal(page, page, "Definir orçamento");
  await budget.getByLabel("Categoria do orçamento").selectOption("Mercado");
  await budget.getByLabel("Valor por mês").fill("400");
  await budget.getByRole("button", { name: "Salvar orçamento" }).click();
  await section(page, "Orçamento do mês").getByText("Gasto R$ 150,00 de R$ 400,00 · ainda previsto R$ 250,00").waitFor();
  await go("/dinheiro");
  await expectFree("R$ 4.260,00");
  step("orçamento reserva só o que ainda não foi gasto na categoria");

  await go("/dinheiro/planejamento");
  const goals = section(page, "Metas");
  const create = await reveal(goals, page, "Criar meta");
  await create.getByLabel("Nome da meta").fill("Viagem");
  await create.getByLabel("Quanto quer juntar").fill("1.200,00");
  await create.getByLabel("Aporte por mês").fill("200");
  await create.getByLabel("Prazo (opcional)").fill(today);
  await create.getByRole("button", { name: "Criar meta" }).click();
  await goals.getByText("Reservado no dinheiro livre neste mês: R$ 200,00.").waitFor();
  await goals.getByText("No ritmo atual, não fecha no prazo.").waitFor();
  await go("/dinheiro");
  await expectFree("R$ 4.060,00");
  await alerts.getByText(/A meta Viagem não fecha até/).waitFor();

  const contribute = async () => {
    await go("/dinheiro/planejamento");
    const box = await reveal(goals, page, "Guardar em Viagem");
    await box.getByLabel("Valor (R$)").fill("200");
    await box.getByLabel("Sai de").selectOption({ label: "Banco" });
    await box.getByLabel("Vai para").selectOption({ label: "Reserva" });
    await box.getByRole("button", { name: "Guardar" }).click();
    await goals.getByText("R$ 200,00 de R$ 1.200,00 (16%)").waitFor();
  };
  await contribute();
  await go("/dinheiro");
  await expectFree("R$ 4.060,00");
  await row(section(page, "Contas e cartões"), "Reserva").getByText("R$ 200,00", { exact: true }).waitFor();
  step("aporte é transferência real: a poupança cresce e o dinheiro livre não muda");

  await openRow(section(page, "Últimos lançamentos"), page, "Transferência");
  await page.getByRole("button", { name: /Desfazer lançamento: Transferência/ }).click();
  await until(async () => (await rows("select saved_cents::int s from goal_progress where owner_id=$1", [A.id]))[0].s === 0, "meta voltou");
  await expectFree("R$ 4.060,00");
  await contribute();
  step("desfazer a transferência desfaz o aporte");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/planejamento.png`, fullPage: true });

  // ---------- alertas ----------
  await go("/configuracoes/dinheiro");
  const settings = section(page, "Alertas");
  await settings.getByLabel("Fatura perto do limite").uncheck();
  await settings.getByRole("button", { name: "Salvar alertas" }).click();
  await settings.getByText("Alertas salvos.").waitFor();
  await page.reload();
  check(!(await settings.getByLabel("Fatura perto do limite").isChecked()), "continua desligado");
  await go("/dinheiro");
  await hero.waitFor();
  check((await page.getByText("do limite de R$ 400,00").count()) === 0, "alerta desligado some");
  step("cada alerta pode ser desligado");

  for (const day of ["05", "06", "07"]) {
    await launch({ amount: "10", category: "Transporte", description: `Ônibus ${day}`, day: previousDay(day) });
  }
  await launch({ amount: "50", category: "Transporte", description: "Táxi" });
  await go("/dinheiro");
  await alerts.getByText("Táxi (R$ 50,00) é mais que o dobro da sua média em Transporte, R$ 10,00.").waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dinheiro-completo.png`, fullPage: true });
  step("gasto fora do comum é comparado com o histórico da categoria");

  // ---------- fechamento ----------
  await launch({ type: "Receita", amount: "3.000,00", category: "Salário", day: previousDay("10") });
  await go("/dinheiro/fechamento");
  const summary = section(page, "4. Resumo do mês");
  const value = (label) => summary.locator("dl > div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd").innerText();
  await summary.waitFor();
  check((await value("Receitas")) === "R$ 3.000,00", "receitas");
  check((await value("Gastos")) === "R$ 30,00", "gastos sem transferências");
  check((await value("Sobrou")) === "R$ 2.970,00", "resultado");
  const finish = section(page, "5. Concluir");
  await finish.getByLabel("O que aprendi neste mês (opcional)").fill("Gastar menos com transporte");
  await finish.getByRole("button", { name: "Fechar mês" }).click();
  await finish.getByText("Mês fechado.").waitFor();
  await finish.getByText("Anotação: Gastar menos com transporte").waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/fechamento.png`, fullPage: true });
  step("fechamento do mês anterior guarda o resumo e a anotação");

  await launch({ amount: "5", category: "Transporte", day: previousDay("08") });
  await go("/dinheiro/fechamento");
  await finish.getByText("Os lançamentos mudaram depois do fechamento.").waitFor();
  await finish.getByRole("button", { name: "Reabrir mês" }).click();
  await finish.getByRole("button", { name: "Fechar mês" }).waitFor();
  await go(`/dinheiro/fechamento?mes=${monthStart(0).slice(0, 7)}`);
  await page.getByText("Este mês ainda não terminou.").waitFor();
  check((await page.getByRole("button", { name: "Fechar mês" }).count()) === 0, "mês atual não fecha");
  step("avisa se algo mudou, reabre, e o mês atual não pode ser fechado");

  // ---------- exportação ----------
  await go("/configuracoes/conta");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Todos os dados (JSON)" }).click(),
  ]);
  check(/^aurevo-dados-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()), "nome do arquivo");
  const data = JSON.parse(readFileSync(await download.path(), "utf8"));
  const [counts] = await rows("select (select count(*) from transactions where owner_id=$1)::int t, (select count(*) from accounts where owner_id=$1)::int a", [A.id]);
  check(data.transactions.length === counts.t && data.accounts.length === counts.a, "contagens da exportação");
  check(data.goals.length === 1 && data.budgets.length === 1 && data.profile.display_name === "Teste Completo A", "conteúdo");
  const csv = await page.request.get(`${APP}/api/export?formato=csv`);
  const text = (await csv.body()).toString("utf8");
  check(csv.status() === 200 && text.startsWith('﻿"data";"tipo";"valor"'), "cabeçalho da planilha");
  check(text.includes(';"-150,00";"Mercado";"Feira";') && !text.includes("'-"), "valor negativo continua número");
  check(text.includes(';"1/3"') && text.includes(';"3/3"'), "parcelas na planilha");
  step("exportação traz todos os dados e a planilha mantém os números");

  const other = await signedIn(B);
  const theirs = await (await other.request.get(`${APP}/api/export`)).text();
  check(!theirs.includes("Geladeira") && !theirs.includes(A.id), "B não exporta nada de A");
  await other.goto(`${APP}/dinheiro/planejamento`);
  await other.getByText("Nenhuma meta ainda.").waitFor();
  check((await other.getByText("Animais").count()) === 0, "B não vê categorias de A");
  const anonymous = await fetch(`${APP}/api/export`);
  check(anonymous.status === 401, "sem sessão: " + anonymous.status);
  state.current = page;
  step("outra conta e quem não entrou não recebem os dados");
});
