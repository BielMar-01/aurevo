import { readFileSync } from "node:fs";
import { closeModal, entrySheet, settle, openRow, dialogsLeft } from "./modals.mjs";
import { check, reveal, run, section, SHOTS, step, until } from "./harness.mjs";

const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const addDays = (n) => new Date(Date.parse(`${today}T12:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);

await run(3134, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Dinheiro Extra");
  const page = await signedIn(A);
  const go = (path) => page.goto(`${APP}${path}`);
  const accounts = () => section(page, "Contas e cartões");
  const listRow = (scope, text) => scope.getByRole("listitem").filter({ has: page.getByText(text, { exact: true }) }).first();
  const balance = async (name) =>
    Number((await rows("select b.balance_cents from account_balances b where owner_id=$1 and name=$2", [A.id, name]))[0].balance_cents);
  const addAccount = async (name, kind, value, extra = async () => {}) => {
    const box = await reveal(page, page, "Adicionar conta ou cartão");
    await box.getByLabel("Nome").fill(name);
    await box.getByLabel("Tipo").selectOption(kind);
    await box.getByLabel("Saldo de hoje").fill(value);
    await extra(box);
    await box.getByRole("button", { name: "Adicionar conta" }).click();
    await listRow(accounts(), name).waitFor();
  };

  // ---------- cartão adicional e fechamento ----------
  await go("/dinheiro");
  await addAccount("Banco", "checking", "5.000,00");
  await addAccount("Reserva", "savings", "0");
  await addAccount("Roxinho", "credit_card", "0", async (box) => {
    await box.getByLabel("Dia que fecha").fill("31");
    await box.getByLabel("Dia que vence").fill("10");
    await box.getByLabel("Limite (opcional)").fill("2.000,00");
  });
  await addAccount("Cartão da Lia", "credit_card", "0", async (box) => {
    await box.getByLabel("É adicional de outro cartão?").selectOption({ label: "Adicional de Roxinho" });
    check((await box.getByLabel("Dia que fecha").count()) === 0, "adicional não tem fatura");
  });
  await listRow(accounts(), "Cartão da Lia").getByText("Cartão adicional de Roxinho").waitFor();

  const launch = async ({ amount, account = "Banco", category, description, installments, type }) => {
    await go("/lancar");
    const sheet = entrySheet(page);
    if (type) await sheet.getByText(type, { exact: true }).click();
    await sheet.getByLabel("Valor (R$)").fill(amount);
    await sheet.getByLabel("Conta ou cartão", { exact: true }).selectOption({ label: account });
    if (installments) await sheet.getByLabel("Parcelas").selectOption(installments);
    await sheet.getByLabel("Categoria").selectOption(category);
    if (description) await sheet.getByLabel("Descrição (opcional)").fill(description);
    await sheet.getByRole("button", { name: "Registrar", exact: true }).click();
    await sheet.waitFor({ state: "detached" });
    await page.getByText("Lançamento registrado.").waitFor();
  };
  await launch({ amount: "100", account: "Cartão da Lia", category: "Lazer", description: "Cinema" });
  await launch({ amount: "600", account: "Roxinho", category: "Compras", description: "Celular", installments: "3" });
  await go("/dinheiro");
  await accounts().getByText("Fatura R$ 300,00").waitFor();
  await accounts().getByText("Gastos R$ 100,00").waitFor();
  const roxinho = await openRow(accounts(), page, "Roxinho");
  await roxinho.getByText("Limite R$ 2.000,00 · disponível R$ 1.300,00").waitFor();
  const forecast = await reveal(roxinho, page, "Próximas faturas de Roxinho");
  check((await forecast.getByRole("listitem").count()) === 2, "duas faturas à frente");
  await closeModal(page);
  step("cartão adicional soma na fatura e no limite do principal; mostra as próximas faturas");

  // ---------- pagar parte da fatura ----------
  const pay = await reveal(await openRow(accounts(), page, "Roxinho"), page, "Pagar fatura do Roxinho");
  await pay.getByLabel("Quanto vai pagar (R$)").fill("100,00");
  await pay.getByLabel("Juros e encargos cobrados (opcional)").fill("7,50");
  await pay.getByRole("button", { name: "Registrar pagamento" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await accounts().getByText("Fatura R$ 207,50").waitFor();
  check((await balance("Banco")) === 490000, "saiu do banco");
  await until(async () => (await rows("select 1 from transactions where owner_id=$1 and category='Juros e tarifas' and amount_cents=-750", [A.id])).length === 1, "encargo");
  step("paga parte da fatura e registra os juros como gasto no cartão");

  // ---------- estorno, antecipação, edição e histórico ----------
  await go("/dinheiro/lancamentos");
  const entries = page.locator("section.card").last();
  const refund = await reveal(await openRow(entries, page, "Cinema"), page, "Estornar Cinema");
  await refund.getByLabel("Valor que voltou (R$)").fill("150");
  await refund.getByRole("button", { name: "Registrar estorno" }).click();
  await refund.getByText("O estorno não pode passar do valor da compra.").waitFor();
  await refund.getByLabel("Valor que voltou (R$)").fill("40");
  await refund.getByRole("button", { name: "Registrar estorno" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await page.getByText("Estorno: Cinema", { exact: true }).waitFor();
  await page.getByText(/Gastos R\$ 267,50/).waitFor();
  await openRow(entries, page, "Cinema");
  await page.getByRole("button", { name: /Desfazer lançamento: Cinema/ }).click();
  await page.getByText("Esta compra tem estorno.").waitFor();
  await closeModal(page);
  step("estorno abate o gasto, tem limite e protege a compra");

  const early = await reveal(await openRow(entries, page, "Celular (1/3)"), page, "Antecipar parcelas de Celular (1/3)");
  await early.getByLabel("Quantas parcelas (as últimas)").fill("1");
  await early.getByLabel("Desconto recebido (opcional)").fill("10");
  await early.getByRole("button", { name: "Antecipar", exact: true }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await page.getByText("Celular (3/3)", { exact: true }).waitFor();
  await until(async () => (await rows("select count(*)::int n from transactions where owner_id=$1 and installment_group is not null and occurred_on=$2", [A.id, today]))[0].n === 2, "antecipada");
  step("antecipa a última parcela para hoje, com desconto");

  const editCinema = await reveal(await openRow(entries, page, "Cinema"), page, "Editar Cinema");
  await editCinema.getByLabel("Valor (R$)").fill("90,00");
  await editCinema.getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  const changes = await reveal(await openRow(entries, page, "Cinema"), page, "Ver alterações (1)");
  await changes.getByText(/-R\$ 100,00/).waitFor();
  await closeModal(page);
  step("editar guarda e mostra como o lançamento era antes");

  await go("/lancar");
  await entrySheet(page).getByText("Transferência", { exact: true }).click();
  await entrySheet(page).getByLabel("Valor (R$)").fill("300");
  await entrySheet(page).getByLabel("De", { exact: true }).selectOption({ label: "Banco" });
  await entrySheet(page).getByLabel("Para", { exact: true }).selectOption({ label: "Reserva" });
  await entrySheet(page).getByRole("button", { name: "Registrar", exact: true }).click();
  await page.getByText("Lançamento registrado.").waitFor();
  await go("/dinheiro/lancamentos");
  const transfer = await openRow(entries, page, "Transferência");
  await transfer.getByRole("button", { name: /^Editar / }).click();
  await page.getByRole("dialog").last().getByLabel("Valor (R$)").fill("350,00");
  await page.getByRole("dialog").last().getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await until(async () => (await balance("Reserva")) === 35000, "transferência editada nas duas pontas");
  step("edita uma transferência nas duas pontas");

  // ---------- contas e receitas que se repetem ----------
  await go("/dinheiro");
  const bills = () => section(page, "Contas a pagar");
  const income = () => section(page, "Receitas esperadas");
  const addBill = async (scope, label, title, amount, day, repeat) => {
    const box = await reveal(scope(), page, label);
    await box.getByLabel("O que é").fill(title);
    await box.getByLabel("Valor (R$)").fill(amount);
    await box.getByLabel(label.includes("receita") ? "Quando deve entrar" : "Vencimento").fill(day);
    if (repeat) await box.getByLabel("Repetição").selectOption({ label: repeat });
    await box.getByRole("button", { name: label }).click();
    await listRow(scope(), title).waitFor();
  };
  await addBill(bills, "Adicionar conta a pagar", "Feira", "50", today, "Toda semana");
  await listRow(bills(), "Feira").getByText(/toda semana/).waitFor();
  await settle(listRow(bills(), "Feira"), page, "Pagar: Feira");
  await listRow(bills(), "Feira").getByText(/vence \d/).waitFor();
  await until(async () => (await rows("select to_char(due_at at time zone 'America/Sao_Paulo','YYYY-MM-DD') d from items where owner_id=$1 and title='Feira' and done_at is null", [A.id]))[0]?.d === addDays(7), "próxima em 7 dias");
  step("conta semanal cria a da semana seguinte");

  const hero = page.locator("section").filter({ has: page.getByRole("heading", { name: "Dinheiro realmente livre" }) }).locator("p").first();
  await addBill(bills, "Adicionar conta a pagar", "Seguro", "80", today, "Todo ano");
  await go("/dinheiro");
  const withBill = await hero.innerText();
  const edit = await openRow(bills(), page, "Seguro");
  await edit.getByRole("button", { name: "Pausar" }).click();
  await listRow(bills(), "Seguro").getByText(/pausada/).waitFor();
  await closeModal(page);
  await until(async () => (await hero.innerText()) !== withBill, "pausada sai do cálculo");
  check((await listRow(bills(), "Seguro").getByRole("button", { name: "Pagar: Seguro", exact: true }).count()) === 0, "pausada não se paga");
  const resume = await openRow(bills(), page, "Seguro");
  await resume.getByRole("button", { name: "Retomar" }).click();
  await resume.getByRole("button", { name: "Pausar" }).waitFor();
  await closeModal(page);
  await until(async () => (await hero.innerText()) === withBill, "volta ao cálculo");
  const again = await reveal(await openRow(bills(), page, "Seguro"), page, "Editar Seguro");
  await again.getByLabel("Próxima data").fill(addDays(40));
  await again.getByRole("button", { name: "Salvar alterações" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await until(async () => (await rows("select to_char(due_at at time zone 'America/Sao_Paulo','YYYY-MM-DD') d from items where owner_id=$1 and title='Seguro'", [A.id]))[0].d === addDays(40), "data mudada");
  step("pausar tira do cálculo; dá para mudar o vencimento");

  await go("/dinheiro");
  const before = await hero.innerText();
  await addBill(income, "Adicionar receita esperada", "Salário da firma", "3.000,00", today, "Todo mês");
  await go("/dinheiro");
  check((await hero.innerText()) === before, "receita esperada não entra no livre");
  await settle(listRow(income(), "Salário da firma"), page, "Recebi: Salário da firma", "Confirmar recebimento");
  await until(async () => (await rows("select 1 from transactions where owner_id=$1 and kind='income' and amount_cents=300000", [A.id])).length === 1, "recebida");
  await until(async () => (await hero.innerText()) !== before, "agora entra");
  step("receita esperada só conta depois de recebida e se repete");

  // ---------- Posso comprar? ----------
  const simulator = await reveal(page, page, "Posso comprar?");
  await simulator.getByLabel("Valor (R$)").fill("1.000,00");
  await simulator.getByLabel("Parcelas").selectOption("10");
  await simulator.getByLabel("Juros ao mês, em % (opcional)").fill("2");
  await simulator.getByText(/Você assume R\$ 1\.113,30 em 10 parcelas\. Os juros somam R\$ 113,30\./).waitFor();
  await simulator.getByText(/Próximos meses \(estimativa\)/).click();
  check((await simulator.locator("tbody tr").count()) === 9, "um mês por parcela restante");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dinheiro-extra.png`, fullPage: true });
  await closeModal(page);
  step("simulador calcula juros e estima os próximos meses");

  // ---------- meta: guardar e retirar ----------
  await go("/dinheiro/planejamento");
  const goalBox = await reveal(page, page, "Criar meta");
  await goalBox.getByLabel("Nome da meta").fill("Viagem");
  await goalBox.getByLabel("Quanto quer juntar").fill("1.000,00");
  await goalBox.getByLabel("Quanto já tem guardado").fill("200");
  await goalBox.getByRole("button", { name: "Criar meta" }).click();
  const withdraw = await reveal(await openRow(section(page, "Metas"), page, "Viagem"), page, "Retirar de Viagem");
  await withdraw.getByLabel("Quanto retirar (R$)").fill("500");
  await withdraw.getByRole("button", { name: "Retirar" }).click();
  await withdraw.getByText("Não há tanto guardado nesta meta.").waitFor();
  await withdraw.getByLabel("Quanto retirar (R$)").fill("150");
  await withdraw.getByRole("button", { name: "Retirar" }).click();
  await dialogsLeft(page, 1);
  await closeModal(page);
  await section(page, "Metas").getByText(/R\$ 50,00 de R\$ 1\.000,00/).waitFor();
  step("retira da meta, sem passar do que está guardado");

  // ---------- arquivar ----------
  await go("/dinheiro");
  await addAccount("Conta antiga", "checking", "0");
  const settings = await openRow(accounts(), page, "Conta antiga");
  await settings.getByRole("button", { name: "Arquivar" }).click();
  await reveal(accounts(), page, "Contas arquivadas (1)");
  await go("/lancar");
  await entrySheet(page).getByLabel("Conta ou cartão", { exact: true }).waitFor();
  check((await entrySheet(page).getByLabel("Conta ou cartão", { exact: true }).getByText("Conta antiga").count()) === 0, "arquivada fora do lançamento");
  await go("/dinheiro");
  const archived = await reveal(accounts(), page, "Contas arquivadas (1)");
  await archived.getByRole("button", { name: "Reativar Conta antiga" }).click();
  await listRow(accounts(), "Conta antiga").getByText("Conta corrente").waitFor();
  step("arquiva uma conta zerada e reativa");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => { const a = document.createElement("a"); a.href = "/api/export"; a.download = ""; document.body.append(a); a.click(); }),
  ]);
  const data = JSON.parse(readFileSync(await download.path(), "utf8"));
  check(data.transaction_history.length >= 1 && data.lists.length === 0, "exportação traz o histórico");
  step("a exportação traz o histórico das alterações");
});
