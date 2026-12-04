import { check, reveal, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, habitModal, itemModal, openModal, taskModal, settle, openRow } from "./modals.mjs";

const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

await run(3135, async ({ APP, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Par A");
  const B = await createUser("Teste Par B");
  const use = (page) => (state.current = page);
  const row = (scope, page, text) => scope.getByRole("listitem").filter({ has: page.getByText(text, { exact: true }) }).first();
  const balance = async (user, name) =>
    Number((await rows("select balance_cents from account_balances where owner_id=$1 and name=$2", [user.id, name]))[0].balance_cents);

  // ---------- convite com QR e escolhas ----------
  const a = await signedIn(A);
  const addAccount = async (page, name, kind, value) => {
    await page.goto(`${APP}/dinheiro`);
    const box = await reveal(page, page, "Adicionar conta ou cartão");
    await box.getByLabel("Nome").fill(name);
    await box.getByLabel("Tipo").selectOption(kind);
    await box.getByLabel("Saldo de hoje").fill(value);
    await box.getByRole("button", { name: "Adicionar conta" }).click();
    await row(section(page, "Contas e cartões"), page, name).waitFor();
  };
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço do Casal" }).click();
  await a.getByRole("button", { name: "Gerar convite" }).click();
  const code = (await a.locator('p[data-invite="member"]').innerText()).trim();
  await a.getByText("Mostrar QR code").click();
  const qr = a.getByRole("img", { name: "QR code do convite" });
  await qr.waitFor();
  check((await qr.getAttribute("src")).startsWith("data:image/png;base64,"), "QR gerado no próprio app");
  step("convite com QR code gerado no próprio app");

  const b = await device();
  await b.goto(`${APP}/convite/${code}`);
  await b.waitForURL(`${APP}/entrar`);
  await submitLogin(b, B);
  await b.waitForURL(`${APP}/convite/${code}`);
  await b.getByText("Escolher o que compartilhar (opcional)").click();
  check((await b.getByRole("checkbox", { checked: true }).count()) === 0, "tudo começa desmarcado");
  await b.getByLabel("Lazer", { exact: true }).check();
  await b.getByRole("button", { name: "Entrar no Casal" }).click();
  await b.waitForURL(`${APP}/espacos`);
  const keys = await rows("select key from space_shares where user_id=$1 and enabled", [B.id]);
  check(keys.length === 1 && keys[0].key === "summary:Lazer", "só o marcado fica ligado");
  step("quem entra escolhe o que compartilhar; o resto fica desligado");

  // ---------- só o resumo ----------
  await addAccount(a, "Banco A", "checking", "3.000,00");
  use(b);
  await addAccount(b, "Banco B", "checking", "3.000,00");
  await addAccount(b, "Reserva B", "savings", "0");
  const launch = async (page, amount, category, description, couple) => {
    await page.goto(`${APP}/lancar`);
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Valor (R$)").fill(amount);
    await sheet.getByLabel("Categoria").selectOption(category);
    await sheet.getByLabel("Descrição (opcional)").fill(description);
    if (couple) await sheet.getByLabel("Despesa do casal").check();
    await sheet.getByRole("button", { name: "Registrar", exact: true }).click();
    await page.getByText("Lançamento registrado.").waitFor();
  };
  await launch(b, "41,20", "Lazer", "Presente secreto", false);
  use(a);
  await a.goto(`${APP}/espacos`);
  const summaries = () => section(a, "Só o resumo");
  await summaries().getByRole("heading", { name: /O que Teste Par B compartilhou/ }).waitFor();
  await summaries().getByText("R$ 41,20").waitFor();
  check((await a.getByText("Presente secreto").count()) === 0, "sem detalhes");
  step("a outra pessoa vê só o total da categoria, sem os lançamentos");

  // ---------- divisão ----------
  const settlement = () => section(a, "Acerto do casal");
  const how = await reveal(settlement(), a, "Como dividir");
  await how.getByLabel("Regra").selectOption("income");
  await how.getByRole("button", { name: "Salvar divisão" }).click();
  await how.getByText("Para dividir pela renda, os dois precisam concordar antes.").waitFor();
  await how.getByLabel("Regra").selectOption("percent");
  await how.getByLabel(/Sua parte, em %/).fill("70");
  await how.getByRole("button", { name: "Salvar divisão" }).click();
  await settlement().getByText(/Sua parte nas despesas do casal: 70%/).waitFor();
  await launch(a, "100", "Mercado", "Compra do mês", true);
  await a.goto(`${APP}/espacos`);
  await settlement().getByText("Para acertar, Teste Par B transfere R$ 30,00 para você.").waitFor();
  await settlement().getByText(/Ver despesas do casal \(1\)/).click();
  await settlement().getByText(/sua parte R\$ 70,00/).waitFor();
  step("divisão por porcentagem; renda só com o consentimento dos dois");

  // ---------- acerto: registrar e desfazer ----------
  await settlement().getByRole("button", { name: "Marcar como acertado" }).click();
  await settlement().getByText("Nada a acertar.").waitFor();
  const done = await reveal(settlement(), a, "Acertos feitos (1)");
  await done.getByRole("button", { name: "Registrar na minha conta" }).click();
  await a.getByRole("dialog").getByRole("button", { name: "Registrar", exact: true }).click();
  await done.getByText(/^Registrado na sua conta./).waitFor();
  check((await balance(A, "Banco A")) === 293000, "o valor entrou na conta");
  await done.getByRole("button", { name: "Desfazer acerto" }).click();
  await settlement().getByText("Para acertar, Teste Par B transfere R$ 30,00 para você.").waitFor();
  check((await balance(A, "Banco A")) === 290000, "registro desfeito junto");
  step("registra o acerto na conta e desfaz");

  // ---------- conta da casa ----------
  await a.goto(`${APP}/dinheiro`);
  const bills = (page) => section(page, "Contas a pagar");
  const add = await reveal(bills(a), a, "Adicionar conta a pagar");
  await add.getByLabel("O que é").fill("Internet da casa");
  await add.getByLabel("Valor (R$)").fill("120");
  await add.getByLabel("Vencimento").fill(today);
  await add.getByLabel("Repetição").selectOption({ label: "Todo mês" });
  await add.getByRole("button", { name: "Adicionar conta a pagar" }).click();
  const edit = await openRow(bills(a), a, "Internet da casa");
  await edit.getByRole("button", { name: "Compartilhar com o casal" }).click();
  await row(bills(a), a, "Internet da casa").getByText("Da casa · quem paga: você").waitFor();
  await closeModal(a);
  const hero = (page) => page.locator("section").filter({ has: page.getByRole("heading", { name: "Dinheiro realmente livre" }) }).locator("p").first();
  await until(async () => (await hero(a).innerText()) === "R$ 2.780,00", "pesa para quem paga: " + (await hero(a).innerText()));
  use(b);
  await b.goto(`${APP}/dinheiro`);
  const before = await hero(b).innerText();
  const others = await reveal(bills(b), b, "Da casa, pagas por Teste Par A (1)");
  await others.getByText("Internet da casa", { exact: true }).waitFor();
  check((await hero(b).innerText()) === before, "não pesa para quem não paga");
  await settle(others, b, "Pagar: Internet da casa");
  await until(async () => (await rows("select 1 from transactions where owner_id=$1 and bill_id is not null and couple_space_id is not null", [B.id])).length === 1, "pagamento no acerto");
  await until(async () => (await rows("select 1 from items where owner_id=$1 and title='Internet da casa' and done_at is null", [A.id])).length === 1, "próxima da mesma pessoa");
  step("conta da casa pesa para quem paga; a outra pessoa pode pagar e entra no acerto");

  // ---------- meta do casal ----------
  use(a);
  await a.goto(`${APP}/dinheiro/planejamento`);
  const goalBox = await reveal(a, a, "Criar meta");
  await goalBox.getByLabel("Nome da meta").fill("Viagem a dois");
  await goalBox.getByLabel("Quanto quer juntar").fill("1.000,00");
  await goalBox.getByLabel("Aporte por mês").fill("100");
  await goalBox.getByRole("button", { name: "Criar meta" }).click();
  const goalEdit = await openRow(section(a, "Metas"), a, "Viagem a dois");
  await goalEdit.getByRole("button", { name: "Compartilhar com o casal" }).click();
  await section(a, "Metas").getByText(/Meta do casal/).waitFor();
  await closeModal(a);
  use(b);
  await b.goto(`${APP}/dinheiro/planejamento`);
  const save = await reveal(section(b, "Metas"), b, "Guardar em Viagem a dois");
  await save.getByLabel("Valor (R$)").fill("250");
  await save.getByRole("button", { name: "Guardar" }).click();
  await section(b, "Metas").getByText(/Meta do casal · você guardou R\$ 250,00/).waitFor();
  const theirs = await openRow(section(b, "Metas"), b, "Viagem a dois");
  check((await theirs.getByRole("button", { name: /Compartilhar|Deixar só/ }).count()) === 0, "só quem criou muda quem vê");
  check((await theirs.getByRole("button", { name: "Excluir meta: Viagem a dois" }).count()) === 0, "B não exclui");
  const mine = await reveal(theirs, b, "Editar meta Viagem a dois");
  await mine.getByLabel("Seu aporte por mês").fill("50");
  await mine.getByRole("button", { name: "Salvar meta" }).click();
  await section(b, "Metas").getByText(/plano dos dois: R\$ 150,00 por mês, o seu R\$ 50,00/).waitFor();
  await closeModal(b);
  use(a);
  await a.reload();
  await section(a, "Metas").getByText(/R\$ 250,00 de R\$ 1\.000,00/).waitFor();
  const other = await openRow(section(a, "Metas"), a, "Viagem a dois");
  check((await other.getByText(/Retirar de Viagem a dois/).count()) === 0, "A não retira o que B guardou");
  await closeModal(a);
  step("meta do casal soma os dois, cada um com o seu plano e o seu dinheiro");

  // ---------- hábito compartilhado ----------
  await a.goto(`${APP}/habitos`);
  const habits = (page) => section(page, "Rotina");
  const newHabit = a.getByRole("dialog", { name: "Novo hábito ou meta" });
  await (await habitModal(a)).getByLabel("Nome do hábito").fill("Caminhar juntos");
  await newHabit.getByLabel("Quem vê").selectOption({ label: "Casal" });
  await newHabit.getByRole("button", { name: "Adicionar" }).click();
  await a.getByRole("button", { name: "Marcar hoje: Caminhar juntos" }).click();
  await until(async () => (await rows("select 1 from habit_checks where user_id=$1", [A.id])).length === 1, "marcado por A");
  use(b);
  await b.goto(`${APP}/habitos`);
  await b.reload();
  await habits(b).getByText("Hoje também: Teste Par A").waitFor();
  await habits(b).getByText("Pendente").waitFor();
  await b.getByRole("button", { name: "Marcar hoje: Caminhar juntos" }).click();
  await habits(b).getByText(/Feito hoje/).waitFor();
  await until(async () => (await rows("select 1 from habit_checks h join items i on i.id=h.item_id where i.title='Caminhar juntos'")).length === 2, "cada um com o seu");
  check((await b.getByRole("button", { name: "Excluir hábito: Caminhar juntos" }).count()) === 0, "B não exclui");
  await b.getByRole("button", { name: "Desmarcar hoje: Caminhar juntos" }).click();
  await until(async () => (await rows("select 1 from habit_checks where user_id=$1", [A.id])).length === 1 && (await rows("select 1 from habit_checks where user_id=$1", [B.id])).length === 0, "desmarca só o dele");
  step("hábito do casal: cada pessoa marca o próprio dia");
  if (SHOTS) {
    use(a);
    await a.goto(`${APP}/espacos`);
    await a.screenshot({ path: `${SHOTS}/casal-completo.png`, fullPage: true });
  }

  // ---------- o dono remove ----------
  use(b);
  await b.goto(`${APP}/espacos`);
  check((await b.getByRole("button", { name: /^Remover/ }).count()) === 0, "quem não é dono não remove");
  use(a);
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Remover Teste Par B" }).click();
  await a.getByText("Falta a outra pessoa entrar.").waitFor();
  use(b);
  await b.reload();
  await b.getByRole("button", { name: "Criar espaço do Casal" }).waitFor();
  step("o Dono remove a outra pessoa, que deixa de ver o casal");
});
