// Bloco A: cartões e parcelas, até onde vai o dinheiro livre e as linhas que abrem os detalhes.
import { check, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, dialogsLeft, openRow } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const TODAY = day(0);
const monthEnd = new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)), 0)).toISOString().slice(0, 10);
const brl = (cents) => `R$ ${(cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const plain = (text) => text.replace(/ /g, " ");

await run(3148, async ({ APP, rows, createUser, signedIn }) => {
  // Sem escolher o período: vale o padrão do banco, "até a próxima receita".
  const A = await createUser("Teste Cartão A", { horizon: null });
  const B = await createUser("Teste Cartão B");
  const a = await signedIn(A);
  const main = a.getByRole("main");
  const top = () => a.getByRole("dialog").last();
  const entries = () => rows("select amount_cents::int cents, installment_no no, to_char(occurred_on,'YYYY-MM-DD') d from transactions where owner_id=$1 and deleted_at is null and kind='expense' order by occurred_on, installment_no", [A.id]);
  await rows("insert into accounts (owner_id, name, kind, opening_balance_cents) values ($1,'Banco','checking',100000)", [A.id]);

  // ---------- sem cartão ----------
  await a.goto(`${APP}/dinheiro`);
  await a.getByRole("navigation", { name: "Dinheiro" }).getByRole("link", { name: "Cartões" }).click();
  await a.waitForURL(`${APP}/dinheiro/cartoes`);
  await a.getByText("Nenhum cartão ainda.", { exact: false }).waitFor();
  await a.getByRole("button", { name: "Adicionar cartão" }).click();
  check((await top().getByLabel("Tipo").inputValue()) === "credit_card", "já vem como cartão");
  await top().getByLabel("Nome", { exact: true }).fill("Roxo");
  await top().getByLabel("Dia que fecha").fill("28");
  await top().getByLabel("Dia que vence").fill("10");
  await top().getByLabel("Limite (opcional)").fill("2.000,00");
  await top().getByRole("button", { name: "Adicionar conta" }).click();
  await dialogsLeft(a, 0);
  await section(a, "Roxo").waitFor();
  step("sem cartão, a tela convida a cadastrar, já com o tipo escolhido");

  // ---------- compra parcelada e à vista, pelo botão do cartão ----------
  const buy = async (amount, installments, description) => {
    await a.getByRole("button", { name: "Nova compra no Roxo" }).click();
    await top().getByLabel("Conta ou cartão").waitFor();
    check((await top().getByLabel("Conta ou cartão").locator("option:checked").innerText()) === "Roxo", "cartão já escolhido");
    await top().getByLabel("Valor (R$)").fill(amount);
    if (installments) await top().getByLabel("Parcelas").selectOption(installments);
    await top().getByLabel("Categoria").selectOption("Compras");
    await top().getByLabel("Descrição (opcional)").fill(description);
    await top().getByRole("button", { name: "Registrar", exact: true }).click();
    await dialogsLeft(a, 0);
  };
  await buy("600,00", "6", "Notebook");
  await buy("50,00", null, "Tênis");
  const credit = a.getByRole("region", { name: "No crédito" });
  await until(async () => plain(await credit.innerText()).includes("R$ 650,00"), "total devido: " + (await credit.innerText()));
  const summary = plain(await credit.innerText());
  check(summary.includes("R$ 150,00") && summary.includes("R$ 500,00") && summary.includes("1 compra, até"), "faturas e parcelas: " + summary);
  check((await entries()).length === 7, "seis parcelas e uma à vista");
  step("nova compra pelo cartão: total devido, fatura atual e parcelas a entrar");

  // ---------- a compra parcelada ----------
  const plans = a.getByRole("list", { name: "Compras com parcelas por vir" });
  const row = plans.getByRole("listitem");
  await until(async () => (await row.count()) === 1, "uma compra parcelada (a à vista não entra)");
  const text = plain(await row.innerText());
  check(text.includes("Faltam 5 de 6 · R$ 500,00"), "quantas faltam: " + text);
  check(text.includes("R$ 100,00 por mês") && text.includes("total R$ 600,00") && text.includes("Roxo"), "mensal e total: " + text);
  const months = a.getByRole("list", { name: "Parcelas por mês" }).getByRole("listitem");
  check((await months.count()) === 6, "um mês por parcela");
  check(plain(await months.first().innerText()).includes("R$ 100,00") , "valor do mês");
  await section(a, "Roxo").getByText(/Limite usado: R\$\s650,00 de R\$\s2\.000,00 \(33%\)/).waitFor();
  await section(a, "Roxo").getByText(/Compras desta fatura \(2\)/).click();
  const invoice = a.getByRole("list", { name: "Compras desta fatura" });
  await invoice.getByText("Tênis").waitFor();
  await invoice.getByText(/parcela 1 de 6/).waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/cartoes.png`, fullPage: true });
  step("cada compra mostra quantas parcelas faltam, valor por mês, total e o que falta; limite, meses e fatura");

  const details = await openRow(plans, a, "Notebook");
  const parts = details.getByRole("list", { name: "Parcelas", exact: true }).getByRole("listitem");
  check((await parts.count()) === 6, "seis parcelas nos detalhes");
  check((await parts.first().innerText()).includes("já na fatura") && (await parts.nth(1).innerText()).includes("a entrar"), "situação de cada uma");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/cartoes-detalhes.png` });
  await details.getByRole("button", { name: "Antecipar parcelas de Notebook" }).click();
  await top().getByLabel("Quantas parcelas (as últimas)").fill("1");
  await top().getByRole("button", { name: "Antecipar", exact: true }).click();
  await dialogsLeft(a, 1);
  await until(async () => plain(await top().innerText()).includes("4, somando R$ 400,00"), "antecipada nos detalhes");
  await closeModal(a);
  await until(async () => plain(await row.innerText()).includes("Faltam 4 de 6 · R$ 400,00"), "antecipada na lista");
  step("detalhes com todas as parcelas; antecipar atualiza quantas faltam");

  await (await openRow(plans, a, "Notebook")).getByRole("button", { name: "Desfazer compra parcelada: Notebook" }).click();
  await until(async () => (await entries()).length === 1, "só a à vista fica");
  await a.getByText("Nenhuma compra com parcelas por vir.").waitFor();
  await dialogsLeft(a, 0);
  step("desfazer a compra tira todas as parcelas");
  await buy("600,00", "6", "Notebook");

  // ---------- até onde vai o dinheiro livre ----------
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  const bill = (title, cents, offset, extra = {}) =>
    rows("insert into items (space_id, owner_id, kind, visibility, title, due_at, data) values ($1,$2,'bill','private',$3,$4,$5)",
      [personal, A.id, title, `${day(offset)}T12:00:00-03:00`, JSON.stringify({ amount_cents: cents, category: "Moradia", ...extra })]);
  await bill("Luz", 10000, 3);
  await bill("Aluguel", 20000, 10);
  await bill("Salário", 300000, 5, { income: true });
  await a.goto(`${APP}/dinheiro`);
  const free = section(a, "Dinheiro realmente livre");
  const value = async () => plain(await free.locator("p").first().innerText());
  const note = async () => plain(await free.locator("p").nth(1).innerText());
  await until(async () => (await value()) === "R$ 750,00", "até a receita: " + (await value()));
  check((await note()).includes("quando entra “Salário”"), "diz até quando: " + (await note()));
  await a.goto(`${APP}/hoje`);
  await until(async () => (await value()) === "R$ 750,00", "Hoje igual: " + (await value()));
  check((await note()).includes("quando entra “Salário”"), "Hoje diz até quando");
  step("o dinheiro livre vai até a próxima receita: pesa a conta de antes dela, não a de depois");

  const choose = async (label) => {
    await a.goto(`${APP}/configuracoes/dinheiro`);
    const box = section(a, "Cálculo do dinheiro livre");
    await box.getByLabel("Dinheiro livre: contar as contas").selectOption({ label });
    await box.getByRole("button", { name: "Salvar cálculo" }).click();
    await box.getByText("Cálculo salvo.").waitFor();
    await a.goto(`${APP}/dinheiro`);
  };
  await choose("Próximos 30 dias");
  await until(async () => (await value()) === "R$ 550,00", "30 dias: " + (await value()));
  check((await note()).startsWith("Próximos 30 dias"), "nota: " + (await note()));
  await choose("Até o fim do mês");
  const expected = 100000 - 15000 - (day(3) <= monthEnd ? 10000 : 0) - (day(10) <= monthEnd ? 20000 : 0);
  await until(async () => (await value()) === brl(expected), `fim do mês: ${await value()}, esperava ${brl(expected)}`);
  check((await note()).startsWith("Até o fim do mês"), "nota: " + (await note()));
  await choose("Até a próxima receita");
  await until(async () => (await value()) === "R$ 750,00", "voltou");
  step("dá para escolher até a receita, 30 dias ou o fim do mês, e a escolha fica salva");

  // ---------- resumo enxuto ----------
  check((await main.getByRole("button", { name: /^(Editar|Estornar|Antecipar|Excluir conta)/ }).count()) === 0, "sem botões repetidos nas linhas");
  const recent = section(a, "Últimos lançamentos");
  const tennis = await openRow(recent, a, "Tênis");
  await tennis.getByRole("button", { name: "Editar Tênis" }).waitFor();
  await tennis.getByRole("button", { name: "Estornar Tênis" }).waitFor();
  await tennis.getByRole("button", { name: /Desfazer lançamento: Tênis/ }).waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/detalhe-lancamento.png` });
  await closeModal(a);
  await a.getByRole("link", { name: "Ver cartões e parcelas" }).click();
  await a.waitForURL(`${APP}/dinheiro/cartoes`);
  if (SHOTS) {
    await a.goto(`${APP}/dinheiro`);
    await a.screenshot({ path: `${SHOTS}/dinheiro-enxuto.png`, fullPage: true });
  }
  step("no Resumo, tocar na linha abre os detalhes com as ações");

  const b = await signedIn(B);
  await b.goto(`${APP}/dinheiro/cartoes`);
  await b.getByText("Nenhum cartão ainda.", { exact: false }).waitFor();
  check((await b.getByText("Notebook").count()) === 0, "outra conta não vê nada");
  step("outra conta não vê os cartões nem as parcelas");
});
