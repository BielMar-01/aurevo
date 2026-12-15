// Bloco C: o "+" cria qualquer coisa, os modais não jogam fora o que foi preenchido, o "voltar"
// fecha o modal e o lançamento abre mais pronto.
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { dialogsLeft, openTask } from "./modals.mjs";

await run(3151, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Criar A");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const top = () => a.getByRole("dialog").last();
  const nav = () => a.getByRole("navigation", { name: "Principal" });
  const plus = () => nav().getByRole("button", { name: /^(Criar|Novo registro)$/ });
  const pick = async (name) => {
    await plus().click();
    await top().getByRole("button", { name, exact: true }).click();
  };
  const url = () => a.url().replace(APP, "");
  const back = () => a.evaluate(() => history.back());
  const items = (kind) => rows("select title from items where owner_id=$1 and kind=$2 and deleted_at is null order by title", [A.id, kind]);
  /** As perguntas de descarte, com a resposta escolhida. */
  let answer = true;
  a.removeAllListeners("dialog");
  a.on("dialog", (d) => { a.questions.push(d.message()); void (answer ? d.accept() : d.dismiss()); });
  const asked = () => a.questions.filter((q) => q === "Descartar o que você preencheu?").length;

  // ---------- sem conta: o link de dentro do modal navega ----------
  await a.goto(`${APP}/tarefas`);
  await pick("Gasto");
  await top().getByRole("link", { name: "Dinheiro" }).click();
  await a.waitForURL(`${APP}/dinheiro`);
  await dialogsLeft(a, 0);
  await a.waitForTimeout(800);
  check(url() === "/dinheiro", "o link não é desfeito: " + url());
  step("um link dentro do modal leva à tela certa");

  await rows("insert into accounts (owner_id, name, kind, opening_balance_cents) values ($1,'Banco','checking',100000)", [A.id]);
  await rows("insert into accounts (owner_id, name, kind, opening_balance_cents) values ($1,'Carteira','wallet',5000)", [A.id]);

  // ---------- o "+" ----------
  for (const [path, first] of [["/hoje", "Tarefa"], ["/tarefas", "Tarefa"], ["/listas", "Item de lista"], ["/habitos", "Hábito ou meta"], ["/dinheiro", "Gasto"], ["/treinos", "Ficha de treino"], ["/configuracoes", "Tarefa"]]) {
    await a.goto(`${APP}${path}`);
    await plus().click();
    const names = await top().getByRole("listitem").allInnerTexts();
    check(names.length === 6 && names[0].trim() === first, `${path}: primeiro ${names[0]}`);
    if (SHOTS && path === "/tarefas") await a.screenshot({ path: `${SHOTS}/criar-menu.png` });
    await a.keyboard.press("Escape");
    await dialogsLeft(a, 0);
  }
  step("o + oferece as seis opções, com a mais provável da tela em destaque");

  await a.goto(`${APP}/dinheiro`);
  await pick("Tarefa");
  await dialogsLeft(a, 1);
  await top().getByLabel("O que precisa fazer").waitFor();
  await until(async () => top().getByLabel("O que precisa fazer").evaluate((el) => el === document.activeElement), "o cursor começa no nome");
  await top().getByLabel("O que precisa fazer").fill("Tarefa pelo mais");
  await top().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await until(async () => (await items("task")).length === 1, "tarefa gravada");
  await pick("Hábito ou meta");
  await top().getByLabel("Nome do hábito").fill("Hábito pelo mais");
  await top().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await until(async () => (await items("habit")).length === 1, "hábito gravado");
  await pick("Item de lista");
  await top().getByLabel("Lista", { exact: true }).selectOption({ label: "Casa" });
  await top().getByLabel("Novo item").fill("Detergente");
  await top().getByRole("button", { name: "Adicionar", exact: true }).click();
  await top().getByText("Entrou na lista: Detergente").waitFor();
  await top().getByLabel("Novo item").fill("Esponja");
  await top().getByRole("button", { name: "Adicionar", exact: true }).click();
  await top().getByText("Entrou na lista: Esponja").waitFor();
  const before = asked();
  await top().getByRole("button", { name: "Concluir" }).click();
  await dialogsLeft(a, 0);
  check(asked() === before, "nada preenchido, nada a perguntar");
  await until(async () => (await rows("select 1 from items where owner_id=$1 and kind='list_item' and data->>'list'='house'", [A.id])).length === 2, "itens na Casa");
  check(url() === "/dinheiro", "não saiu da tela");
  step("de qualquer tela, o + cria tarefa, hábito e vários itens numa lista");

  await a.goto(`${APP}/hoje`);
  await a.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/hoje"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await pick("Tarefa");
  await top().getByLabel("O que precisa fazer").fill("Criada sem rede");
  await top().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await a.getByRole("main").getByText("Criada sem rede", { exact: true }).waitFor();
  await a.context().setOffline(false);
  await until(async () => (await items("task")).length === 2, "enviada ao voltar a rede");
  step("sem internet, o + cria tarefa, que aparece na hora e sobe depois");

  // ---------- não perder o que foi preenchido ----------
  await a.goto(`${APP}/tarefas`);
  const opener = () => a.getByRole("main").getByRole("button", { name: "Nova tarefa", exact: true }).click();
  const start = asked();
  await opener();
  await a.keyboard.press("Escape");
  await dialogsLeft(a, 0);
  await opener();
  await top().getByLabel("O que precisa fazer").fill("abc");
  await top().getByLabel("O que precisa fazer").fill("");
  await top().getByRole("button", { name: "Fechar", exact: true }).click();
  await dialogsLeft(a, 0);
  check(asked() === start, "sem mudança, fecha direto");
  answer = false;
  await opener();
  await top().getByLabel("O que precisa fazer").fill("Quase perdida");
  await top().getByRole("button", { name: "Fechar", exact: true }).click();
  await until(async () => asked() === start + 1, "perguntou no X");
  await a.keyboard.press("Escape");
  await until(async () => asked() === start + 2, "perguntou no Esc");
  await a.waitForTimeout(400);
  check((await top().getByLabel("O que precisa fazer").inputValue()) === "Quase perdida", "continua preenchido");
  answer = true;
  await top().getByRole("button", { name: "Fechar", exact: true }).click();
  await dialogsLeft(a, 0);
  await opener();
  check((await top().getByLabel("O que precisa fazer").inputValue()) === "", "descartado de verdade");
  await a.keyboard.press("Escape");
  await dialogsLeft(a, 0);
  step("X e Esc perguntam antes de descartar; sem mudança, fecham direto");

  // ---------- o "voltar" ----------
  await a.goto(`${APP}/hoje`);
  await nav().getByRole("link", { name: "Tarefas", exact: true }).click();
  await a.waitForURL(`${APP}/tarefas`);
  await opener();
  await a.waitForTimeout(300);
  await back();
  await dialogsLeft(a, 0);
  check(url() === "/tarefas", "só fechou o modal: " + url());
  await back();
  await a.waitForURL(`${APP}/hoje`);
  step("o voltar fecha o modal sem sair da tela; o seguinte volta de tela");

  await nav().getByRole("link", { name: "Tarefas", exact: true }).click();
  await a.waitForURL(`${APP}/tarefas`);
  await openTask(a, "Tarefa pelo mais");
  await a.getByRole("button", { name: "Editar: Tarefa pelo mais" }).click();
  await dialogsLeft(a, 2);
  await a.waitForTimeout(300);
  await back();
  await dialogsLeft(a, 1);
  await a.waitForTimeout(300);
  await back();
  await dialogsLeft(a, 0);
  check(url() === "/tarefas", "continua em Tarefas");
  step("com um modal sobre outro, cada voltar fecha um");

  await opener();
  await top().getByLabel("O que precisa fazer").fill("Voltar sem perder");
  await a.waitForTimeout(300);
  answer = false;
  const n = asked();
  await back();
  await until(async () => asked() === n + 1, "perguntou no voltar");
  await a.waitForTimeout(500);
  check((await a.getByRole("dialog").count()) === 1 && url() === "/tarefas", "ficou no modal");
  answer = true;
  await back();
  await dialogsLeft(a, 0);
  check(asked() === n + 2 && url() === "/tarefas", "descartou e ficou na tela");
  step("o voltar também pergunta antes de descartar");

  // Fechar pelo X não deixa entradas sobrando: um voltar já sai da tela.
  for (let i = 0; i < 3; i++) {
    await opener();
    await a.waitForTimeout(200);
    await top().getByRole("button", { name: "Fechar", exact: true }).click();
    await dialogsLeft(a, 0);
    await a.waitForTimeout(200);
  }
  await pick("Tarefa");
  await a.waitForTimeout(300);
  await top().getByLabel("O que precisa fazer").fill("Salva e volta");
  await top().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await a.waitForTimeout(500);
  await back();
  await a.waitForURL(`${APP}/hoje`);
  step("abrir e fechar várias vezes não enche o histórico");

  await nav().getByRole("link", { name: "Tarefas", exact: true }).click();
  await a.waitForURL(`${APP}/tarefas`);
  await opener();
  await a.waitForTimeout(300);
  await a.reload();
  await a.getByRole("heading", { name: "Tarefas", level: 1 }).waitFor();
  await a.waitForTimeout(800);
  await opener();
  await a.waitForTimeout(300);
  await back();
  await dialogsLeft(a, 0);
  check(url() === "/tarefas", "depois de recarregar, continua fechando só o modal: " + url());
  step("recarregar com o modal aberto não atrapalha o voltar");

  // ---------- lançamento rápido ----------
  await a.goto(`${APP}/dinheiro`);
  await pick("Gasto");
  const account = () => top().getByLabel("Conta ou cartão").locator("option:checked").innerText();
  const category = () => top().getByLabel("Categoria").inputValue();
  await top().getByLabel("Conta ou cartão").waitFor();
  await until(async () => top().getByLabel("Valor (R$)").evaluate((el) => el === document.activeElement), "o cursor começa no valor");
  check((await account()) === "Banco", "primeira vez: a primeira conta");
  await top().getByLabel("Valor (R$)").fill("18,00");
  await top().getByLabel("Conta ou cartão").selectOption({ label: "Carteira" });
  await top().getByLabel("Descrição (opcional)").fill("Uber para o trabalho");
  check((await category()) === "", "sem histórico, sem sugestão");
  await top().getByLabel("Categoria").selectOption("Transporte");
  await top().getByRole("button", { name: "Registrar", exact: true }).click();
  await dialogsLeft(a, 0);
  await a.getByRole("main").getByText("Uber para o trabalho").first().waitFor();

  await pick("Gasto");
  await top().getByLabel("Conta ou cartão").waitFor();
  check((await account()) === "Carteira", "lembra a última conta");
  const m = asked();
  await a.keyboard.press("Escape");
  await dialogsLeft(a, 0);
  check(asked() === m, "o que veio preenchido sozinho não conta");

  await pick("Gasto");
  await top().getByLabel("Valor (R$)").fill("21,00");
  await top().getByLabel("Descrição (opcional)").fill("uber");
  await until(async () => (await category()) === "Transporte", "categoria sugerida");
  await top().getByText("Categoria sugerida pelo que você já lançou.").waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/lancamento-sugestao.png` });
  await top().getByText("Receita", { exact: true }).click();
  check((await category()) === "", "receita não herda a categoria de gasto");
  await top().getByText("Gasto", { exact: true }).click();
  await top().getByLabel("Categoria").selectOption("Lazer");
  await top().getByLabel("Descrição (opcional)").fill("uber de novo");
  check((await category()) === "Lazer", "a escolha da pessoa vale mais que a sugestão");
  await top().getByRole("button", { name: "Registrar", exact: true }).click();
  await dialogsLeft(a, 0);
  const saved = () => rows("select category, amount_cents::int cents, description from transactions where owner_id=$1 order by created_at", [A.id]);
  await until(async () => (await saved()).length === 2, "dois lançamentos");
  const second = (await saved())[1];
  check(second.category === "Lazer" && Math.abs(second.cents) === 2100, "gravado com a escolha: " + JSON.stringify(second));
  step("o lançamento abre no valor, lembra a conta e sugere a categoria pela descrição");

  const B = await createUser("Teste Criar B");
  const response = await a.request.get(`${APP}/api/session`);
  check((await response.json()).userId === A.id, "a sessão é de quem entrou");
  const guest = await (await a.context().browser().newContext()).newPage();
  check((await guest.request.get(`${APP}/api/session`)).status() === 401, "sem sessão, 401");
  await guest.context().close();
  const b = await signedIn(B);
  await b.goto(`${APP}/dinheiro`);
  await b.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: /^(Criar|Novo registro)$/ }).click();
  await b.getByRole("dialog").getByRole("button", { name: "Gasto", exact: true }).click();
  await b.getByRole("dialog").getByText("Antes de lançar, cadastre uma conta", { exact: false }).waitFor();
  check((await b.getByText("Uber").count()) === 0, "outra conta não vê nada");
  step("a sessão só responde a quem entrou, e outra conta não herda nada");
});
