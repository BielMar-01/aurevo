// Bloco 3: horário nas tarefas, adiar, desfazer exclusão, sugestões de compra, total no Dinheiro e imagens.
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { closeModal, habitModal, itemModal, openModal, taskModal, openTask, dialogsLeft } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);

await run(3144, async ({ APP, db, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Compras A");
  const B = await createUser("Teste Compras B");
  const use = (page) => (state.current = page);
  const items = (title) => rows(
    `select id, owner_id, visibility, data, done_at is not null as done, deleted_at is not null as deleted,
       to_char(due_at at time zone 'America/Sao_Paulo','YYYY-MM-DD HH24:MI') as due
     from items where title=$1 and owner_id in ($2,$3) order by due_at, created_at`, [title, A.id, B.id]);
  const one = async (title) => (await items(title)).find((i) => !i.deleted);
  const row = (page, title) => page.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
  const toast = (page) => page.getByRole("status").filter({ has: page.getByRole("button", { name: "Desfazer" }) });
  const undo = async (page, text) => {
    await toast(page).getByText(text).waitFor();
    await toast(page).getByRole("button", { name: "Desfazer" }).click();
  };

  const a = await signedIn(A);
  await a.goto(`${APP}/tarefas`);
  const addTask = async (title, { date, time, repeat } = {}) => {
    await (await taskModal(a)).getByLabel("O que precisa fazer").fill(title);
    if (date) await a.getByLabel("Data (opcional)").fill(date);
    if (time) await a.getByLabel("Horário (opcional)").fill(time);
    if (repeat) await a.getByLabel("Repetir", { exact: true }).selectOption({ label: repeat });
    await a.getByRole("dialog", { name: "Nova tarefa" }).getByRole("button", { name: "Adicionar" }).click();
    await row(a, title).first().waitFor();
  };

  // ---------- horário ----------
  await taskModal(a);
  await a.getByLabel("Horário (opcional)").fill("23:59");
  await a.getByText("um lembrete chega nesse horário").waitFor();
  await a.getByLabel("Horário (opcional)").fill("");
  await addTask("Ligar para o banco", { time: "23:59" });
  await row(a, "Ligar para o banco").getByText("hoje, 23h59").waitFor();
  await until(async () => (await one("Ligar para o banco"))?.due === `${day(0)} 23:59`, "prazo no horário");
  check((await one("Ligar para o banco")).data.time === "23:59", "horário gravado");
  await addTask("Tomar remédio", { date: day(-1), time: "08:30" });
  await row(a, "Tomar remédio").getByText(/atrasada, .*, 8h30/).waitFor();
  await addTask("Sem horário", { date: day(0) });
  const order = async () => (await a.getByRole("button", { name: /^Concluir: / }).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label").slice(10))));
  check((await order()).join("|") === "Tomar remédio|Ligar para o banco|Sem horário", "ordem: " + (await order()));
  step("tarefa com horário: sem data vale hoje, aparece na linha e ordena o dia");

  await addTask("Regar a horta", { time: "07:00", repeat: "Todo dia" });
  await a.getByRole("button", { name: "Concluir: Regar a horta" }).click();
  await until(async () => (await items("Regar a horta")).length === 2, "próxima criada");
  check((await items("Regar a horta"))[1].due === `${day(1)} 07:00`, "próxima no mesmo horário");
  await openTask(a, "Sem horário");
  await a.getByRole("button", { name: "Editar: Sem horário" }).click();
  const panel = a.getByRole("dialog").last();
  await panel.getByLabel("Horário (opcional)").fill("18:15");
  await panel.getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(a, 1);
  await until(async () => (await one("Sem horário")).due === `${day(0)} 18:15`, "horário posto na edição");
  await a.getByRole("button", { name: "Editar: Sem horário" }).click();
  await panel.getByLabel("Horário (opcional)").fill("");
  await panel.getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(a, 1);
  await closeModal(a);
  await until(async () => { const t = await one("Sem horário"); return t.due === `${day(0)} 12:00` && !t.data.time; }, "horário tirado");
  step("a repetição mantém o horário; editar põe e tira");

  // ---------- adiar ----------
  await openTask(a, "Tomar remédio");
  await a.getByRole("button", { name: "Amanhã", exact: true }).click();
  await until(async () => (await one("Tomar remédio")).due === `${day(1)} 08:30`, "adiada para amanhã");
  await openTask(a, "Tomar remédio");
  check((await a.getByRole("group", { name: "Adiar: Tomar remédio" }).count()) === 0, "o que é de depois não se adia");
  await closeModal(a);
  await undo(a, "Adiada para amanhã: Tomar remédio");
  await until(async () => (await one("Tomar remédio")).due === `${day(-1)} 08:30`, "volta ao dia anterior");
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay();
  if (weekday !== 0) {
    const monday = day(((8 - weekday) % 7) || 7);
    await openTask(a, "Tomar remédio");
    await a.getByRole("button", { name: "Próxima semana", exact: true }).click();
    await until(async () => (await one("Tomar remédio")).due === `${monday} 08:30`, "adiada para segunda");
  }
  step("adiar para amanhã ou semana que vem mantém o horário, e dá para desfazer");

  // ---------- desfazer exclusão ----------
  const questions = a.questions.length;
  await openTask(a, "Ligar para o banco");
  await a.getByRole("button", { name: "Excluir: Ligar para o banco" }).click();
  await row(a, "Ligar para o banco").waitFor({ state: "detached" });
  await until(async () => (await items("Ligar para o banco"))[0].deleted, "excluída no servidor");
  check(a.questions.length === questions, "sem pergunta de confirmação");
  await undo(a, "Excluída: Ligar para o banco");
  await row(a, "Ligar para o banco").waitFor();
  await until(async () => !(await items("Ligar para o banco"))[0].deleted, "restaurada no servidor");
  step("excluir não pergunta mais, e Desfazer traz de volta");

  const context = a.context();
  await context.setOffline(true);
  await openTask(a, "Sem horário");
  await a.getByRole("button", { name: "Excluir: Sem horário" }).click();
  await row(a, "Sem horário").waitFor({ state: "detached" });
  await undo(a, "Excluída: Sem horário");
  await row(a, "Sem horário").waitFor();
  await openTask(a, "Sem horário");
  await a.getByRole("button", { name: "Amanhã", exact: true }).click();
  await context.setOffline(false);
  await until(async () => { const [t] = await items("Sem horário"); return !t.deleted && t.due === `${day(1)} 12:00`; }, "fila enviada");
  check((await a.getByText("Não consegui salvar").count()) === 0, "nada recusado");
  step("sem rede: desfazer e adiar sobem na ordem quando a conexão volta");

  // ---------- compras ----------
  await a.goto(`${APP}/listas`);
  const addItem = async (title, { quantity, price } = {}) => {
    await (await itemModal(a)).getByLabel("Novo item").fill(title);
    if (quantity) await a.getByLabel("Quantidade (opcional)").first().fill(quantity);
    if (price) await a.getByLabel("Preço (opcional)").fill(price);
    await a.getByRole("button", { name: "Adicionar", exact: true }).click();
    await row(a, title).waitFor();
    await closeModal(a);
  };
  await addItem("Leite", { quantity: "2 L", price: "11,80" });
  await addItem("Banana", { price: "6,00" });
  await addItem("Detergente");
  await addItem("Treco qualquer");
  const artOf = (title) => row(a, title).locator("[data-art]").first().getAttribute("data-art");
  check((await artOf("Leite")) === "dairy" && (await artOf("Banana")) === "fruit" && (await artOf("Detergente")) === "cleaning" && (await artOf("Treco qualquer")) === "plain", "ilustração pelo nome");
  check((await a.getByRole("group", { name: "Comprados antes" }).count()) === 0, "nada comprado ainda");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/lista-imagens.png`, fullPage: true });
  step("cada item ganha uma ilustração pelo nome");

  await db.query("insert into accounts (owner_id, name, kind, opening_balance_cents) values ($1,'Carteira','checking',100000)", [A.id]);
  for (const title of ["Leite", "Banana", "Detergente"]) await a.getByRole("button", { name: `Marcar: ${title}`, exact: true }).click();
  await a.getByRole("button", { name: "Registrar a compra no Dinheiro" }).click();
  const purchase = a.getByRole("dialog", { name: "Registrar a compra" });
  await purchase.waitFor();
  check((await purchase.getByLabel("Total da compra (R$)").inputValue()) === "17,80", "soma dos preços");
  await purchase.getByText("(1 sem preço)").waitFor();
  check((await purchase.getByLabel("Categoria").inputValue()) === "Mercado", "categoria sugerida");
  check((await purchase.getByLabel("Descrição").inputValue()) === "Compra: Mercado", "descrição");
  check((await purchase.getByLabel("Despesa do casal").count()) === 0, "lista só minha: sem casal");
  await purchase.getByLabel("Total da compra (R$)").fill("25,90");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/registrar-compra.png`, fullPage: true });
  await purchase.getByRole("button", { name: "Registrar gasto" }).click();
  await toast(a).getByText("Compra registrada no Dinheiro").waitFor();
  await row(a, "Leite").waitFor({ state: "detached" });
  const entries = await rows("select amount_cents::int as cents, category, description from transactions where owner_id=$1 and deleted_at is null", [A.id]);
  check(entries.length === 1 && entries[0].cents === -2590 && entries[0].category === "Mercado" && entries[0].description === "Compra: Mercado", "lançamento: " + JSON.stringify(entries));
  await row(a, "Treco qualquer").waitFor();
  step("ao terminar a compra, o total vai para Dinheiro uma vez e os marcados saem");

  await itemModal(a);
  const suggestions = a.getByRole("group", { name: "Comprados antes" });
  await suggestions.getByRole("button", { name: "Pôr de novo: Leite" }).waitFor();
  await until(async () => (await suggestions.getByRole("button").count()) === 3, "três sugestões");
  await (await itemModal(a)).getByLabel("Novo item").fill("det");
  await until(async () => (await suggestions.getByRole("button").count()) === 1, "filtra pelo que digita");
  await (await itemModal(a)).getByLabel("Novo item").fill("");
  await suggestions.getByRole("button", { name: "Pôr de novo: Leite" }).click();
  await row(a, "Leite").getByText("2 L").waitFor();
  await a.getByRole("button", { name: "Preço de Leite: R$ 11,80. Alterar" }).waitFor();
  await until(async () => (await one("Leite"))?.data.price_cents === 1180 && (await one("Leite")).data.quantity === "2 L", "novo item com os dados");
  check((await suggestions.getByRole("button", { name: "Pôr de novo: Leite" }).count()) === 0, "o que está na lista não é sugerido");
  await closeModal(a);
  await a.reload();
  await itemModal(a);
  await a.getByRole("group", { name: "Comprados antes" }).getByRole("button", { name: "Pôr de novo: Banana" }).waitFor();
  await closeModal(a);
  step("o que já foi comprado volta com um toque, com quantidade e preço");

  await a.getByRole("button", { name: "Marcar: Leite", exact: true }).click();
  await a.getByRole("button", { name: "Limpar marcados (1)" }).click();
  await row(a, "Leite").waitFor({ state: "detached" });
  await undo(a, "1 item saiu da lista.");
  await row(a, "Leite").waitFor();
  await until(async () => Boolean(await one("Leite")), "de volta no servidor");
  step("limpar marcados também dá para desfazer");

  // ---------- imagens ----------
  await a.getByRole("button", { name: "Editar: Treco qualquer" }).click();
  const treco = a.getByRole("dialog");
  await treco.getByText("Trocar imagem").click();
  const gallery = treco.getByRole("radiogroup", { name: "Imagem" });
  check((await gallery.getByText("Ovos", { exact: true }).count()) === 1 && (await gallery.getByText("Meditação").count()) === 0, "galeria de compras");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/galeria-compras.png`, fullPage: true });
  await gallery.getByText("Presente", { exact: true }).click();
  await until(async () => (await one("Treco qualquer")).data.image === "art:gift", "ilustração gravada");
  await closeModal(a);
  check((await artOf("Treco qualquer")) === "gift", "ilustração na tela");
  step("dá para trocar a ilustração de um item, numa galeria de compras");

  // ---------- casal: foto e sugestões separadas ----------
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço do Casal" }).click();
  await a.getByRole("button", { name: "Gerar convite" }).click();
  await a.getByRole("button", { name: "Cancelar convite" }).waitFor();
  const code = (await a.locator('p[data-invite="member"]').innerText()).trim();
  const b = await device();
  await b.goto(`${APP}/convite/${code}`);
  await b.waitForURL(`${APP}/entrar`);
  await submitLogin(b, B);
  await b.waitForURL(`${APP}/convite/${code}`);
  await b.getByRole("button", { name: "Entrar no Casal" }).click();
  await b.waitForURL(`${APP}/espacos`);

  use(a);
  await a.goto(`${APP}/listas#casal`);
  await a.getByRole("button", { name: "Do casal", exact: true }).and(a.locator('[aria-pressed="true"]')).waitFor();
  check((await a.getByRole("group", { name: "Comprados antes" }).count()) === 0, "o que comprei só para mim não vira sugestão do casal");
  await addItem("Queijo da marca certa");
  await until(async () => (await one("Queijo da marca certa"))?.visibility === "shared", "compartilhado");
  const picture = Buffer.from((await a.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800; canvas.height = 600;
    const g = canvas.getContext("2d");
    g.fillStyle = "#c8603f"; g.fillRect(0, 0, 800, 600);
    return canvas.toDataURL("image/png");
  })).split(",")[1], "base64");
  await a.getByRole("button", { name: "Editar: Queijo da marca certa" }).click();
  const cheese = a.getByRole("dialog");
  await cheese.getByText("Trocar imagem").click();
  await cheese.locator('input[type="file"]').setInputFiles({ name: "queijo.png", mimeType: "image/png", buffer: picture });
  await cheese.getByText("Foto salva.").waitFor({ timeout: 30_000 });
  await closeModal(a);
  const shown = (page) => row(page, "Queijo da marca certa").locator("img[data-photo]").first().evaluate((i) => i.naturalWidth === 512);
  await until(async () => shown(a), "foto na tela");
  const id = (await one("Queijo da marca certa")).id;
  use(b);
  await b.goto(`${APP}/listas#casal`);
  await until(async () => shown(b), "a outra pessoa vê a foto");
  await b.getByRole("button", { name: "Marcar: Queijo da marca certa", exact: true }).click();
  await b.getByRole("button", { name: "Registrar a compra no Dinheiro" }).click();
  await b.getByRole("link", { name: "Cadastre uma conta" }).waitFor();
  await db.query("insert into accounts (owner_id, name, kind, opening_balance_cents) values ($1,'Conta B','checking',100000)", [B.id]);
  await b.reload();
  await b.getByRole("button", { name: "Registrar a compra no Dinheiro" }).click();
  const theirs = b.getByRole("dialog", { name: "Registrar a compra" });
  check(await theirs.getByLabel("Despesa do casal").isChecked(), "lista do casal: já vem no acerto");
  await theirs.getByLabel("Total da compra (R$)").fill("42,00");
  await theirs.getByRole("button", { name: "Registrar gasto" }).click();
  await row(b, "Queijo da marca certa").waitFor({ state: "detached" });
  await until(async () => (await rows("select 1 from transactions where owner_id=$1 and amount_cents=-4200 and couple_space_id is not null", [B.id])).length === 1, "despesa do casal");
  await itemModal(b);
  await b.getByRole("group", { name: "Comprados antes" }).getByRole("button", { name: "Pôr de novo: Queijo da marca certa" }).waitFor();
  check((await b.getByRole("button", { name: "Pôr de novo: Leite" }).count()) === 0, "nada do que é só de A");
  step("no casal: foto vista pelos dois, compra no acerto e sugestões separadas das pessoais");

  check((await b.request.get(`${APP}/api/habits/photo?id=${(await one("Treco qualquer")).id}`)).status() === 404, "item de outra pessoa");
  const other = await db.query("select 1 from storage.objects where bucket_id='habit-photos' and name like $1", [`${A.id}/${id}/%`]);
  check(other.rowCount === 1, "um arquivo por item");
  step("o que é só de A continua fechado");

  await closeModal(b);
  await b.context().setOffline(true);
  await itemModal(b);
  await b.getByRole("group", { name: "Comprados antes" }).getByRole("button", { name: "Pôr de novo: Queijo da marca certa" }).click();
  await row(b, "Queijo da marca certa").waitFor();
  await closeModal(b);
  await b.getByRole("button", { name: "Marcar: Queijo da marca certa", exact: true }).click();
  await b.getByRole("button", { name: "Registrar a compra no Dinheiro" }).click();
  await b.getByText("Registrar no Dinheiro precisa de internet.").waitFor();
  await b.context().setOffline(false);
  await until(async () => (await items("Queijo da marca certa")).filter((i) => !i.deleted && i.done).length === 1, "fila enviada");
  step("sem rede: sugestões funcionam e o Dinheiro avisa que precisa de internet");

  use(a);
  const files = async () => (await rows("select 1 from storage.objects where bucket_id='habit-photos' and name like $1", [`${A.id}/%`])).length;
  check((await files()) === 1, "a foto continua depois de o item sair da lista");
  await a.goto(`${APP}/configuracoes/conta`);
  await a.getByText("Excluir minha conta").click();
  await a.getByLabel("Já guardei uma cópia", { exact: false }).check();
  await a.getByLabel("Sua senha, para confirmar").fill(A.password);
  await a.getByRole("button", { name: "Excluir conta para sempre" }).click();
  await a.waitForURL(/\/entrar/);
  check((await files()) === 0, "fotos apagadas com a conta");
  step("excluir a conta apaga também as fotos dos itens de compra");
});
