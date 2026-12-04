// Bloco D: primeiro acesso, busca geral, filtros e gráficos de gastos.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { dialogsLeft, closeModal } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);

await run(3159, async ({ APP, rows, createUser, signedIn, device }) => {
  const A = await createUser("Teste Descobrir A", { welcome: true });
  const B = await createUser("Teste Descobrir B", { welcome: true });
  const a = await signedIn(A);
  const main = a.getByRole("main");
  const dialog = () => a.getByRole("dialog").last();
  const profile = async (user = A) => (await rows("select welcomed_at, hidden_today, checklist_hidden from profiles where id=$1", [user.id]))[0];
  const shot = async (name, page = a, full = true) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }));

  // ---------- recepção ----------
  await dialog().getByRole("heading", { name: "Boas-vindas à Aurevo, Teste" }).waitFor();
  check((await dialog().getByRole("checkbox").count()) === 5, "cinco escolhas");
  check((await dialog().getByRole("checkbox", { checked: true }).count()) === 5, "tudo marcado de início");
  check((await main.getByRole("region", { name: "Primeiros passos" }).count()) === 0, "os passos esperam a recepção");
  await shot("recepcao", a, false);
  await dialog().getByLabel("Dinheiro e contas a pagar").uncheck();
  await dialog().getByLabel("Treinos", { exact: true }).uncheck();
  const asked = a.questions.length;
  await dialog().getByRole("button", { name: "Começar" }).click();
  await dialogsLeft(a, 0);
  check(a.questions.length === asked, "escolher não pergunta se descarta");
  await until(async () => (await profile()).welcomed_at !== null, "recepção gravada");
  check((await profile()).hidden_today.sort().join() === "bills,money,workouts", "escondeu o que não foi escolhido: " + (await profile()).hidden_today);
  await a.reload();
  await main.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();
  check((await a.getByRole("dialog").count()) === 0, "não volta a perguntar");
  check((await main.getByRole("heading", { name: "Contas a vencer" }).count()) === 0, "dinheiro escondido");
  step("a recepção deixa escolher o que acompanhar, esconde o resto de Hoje e não volta");

  // ---------- primeiros passos ----------
  const steps = main.getByRole("region", { name: "Primeiros passos" });
  await steps.getByText("Faltam 4 passos.").waitFor();
  for (const label of ["Criar a primeira tarefa", "Criar um hábito ou uma meta", "Anotar um item de lista", "Convidar alguém para dividir"]) {
    await steps.getByRole("link", { name: new RegExp(`^${label}\\s*,\\s*ainda não feito`) }).waitFor();
  }
  check((await steps.getByText(/conta|treino/i).count()) === 0, "só os passos do que foi escolhido");
  await shot("primeiros-passos", a, false);
  await a.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: "Criar" }).click();
  await dialog().getByRole("button", { name: "Tarefa", exact: true }).click();
  await dialog().getByLabel("O que precisa fazer").fill("Primeira tarefa");
  await dialog().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await steps.getByText("Faltam 3 passos.").waitFor();
  await steps.getByRole("link", { name: /^Criar a primeira tarefa\s*,\s*feito/ }).waitFor();
  await steps.getByRole("button", { name: "Dispensar" }).click();
  await steps.waitFor({ state: "detached" });
  await until(async () => (await profile()).checklist_hidden === true, "dispensado no banco");
  await a.reload();
  await main.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();
  // O aparelho confirma com o servidor logo depois de abrir.
  await until(async () => (await main.getByRole("region", { name: "Primeiros passos" }).count()) === 0, "continua dispensado");
  await a.waitForTimeout(1500);
  check((await main.getByRole("region", { name: "Primeiros passos" }).count()) === 0, "e não volta");
  step("os primeiros passos se marcam sozinhos, mostram só o que foi escolhido e dá para dispensar");

  // ---------- fechar a recepção sem escolher ----------
  const b = await signedIn(B);
  await b.getByRole("dialog").getByRole("heading", { name: /^Boas-vindas/ }).waitFor();
  const bAsked = b.questions.length;
  await b.getByRole("dialog").getByRole("button", { name: "Fechar", exact: true }).click();
  await b.getByRole("dialog").waitFor({ state: "detached" });
  await until(async () => (await profile(B)).welcomed_at !== null, "fechar também termina a recepção");
  check((await profile(B)).hidden_today.length === 0, "fechar não esconde nada");
  check(b.questions.length === bAsked, "fechar não pergunta nada");
  await b.getByRole("main").getByRole("region", { name: "Primeiros passos" }).waitFor();
  await b.close();
  step("fechar a recepção sem escolher deixa tudo à mostra e não pergunta de novo");

  // ---------- dados para procurar ----------
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  const item = (kind, title, data = {}, done = null, due = null) => rows(
    "insert into items (space_id, owner_id, kind, visibility, title, data, done_at, due_at) values ($1,$2,$3,'private',$4,$5,$6,$7)",
    [personal, A.id, kind, title, JSON.stringify(data), done, due]);
  await item("task", "Mandar e-mail para o contador", {}, null, `${day(3)}T15:00:00Z`);
  await item("task", "Comprar pão", {}, new Date().toISOString());
  await item("task", "Comprar presente da Ana");
  await item("habit", "Ler um capítulo");
  for (const title of ["Pão de forma", "Leite", "Café", "Arroz", "Pão sírio"]) await item("list_item", title, { list: "market" });
  const planId = randomUUID();
  await rows("insert into workout_plans (id, space_id, owner_id, name, entries) values ($1,$2,$3,'Treino A',$4)", [planId, personal, A.id, JSON.stringify([{ id: randomUUID(), exercise: "supino-reto", name: "Supino reto com barra", muscle: "chest", sets: 3, reps: 10, rest_s: 60 }])]);
  const account = randomUUID();
  await rows("insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$2,'Banco','checking',900000)", [account, A.id]);
  const money = (offset, cents, category, description, kind = "expense") => rows(
    "insert into transactions (space_id, owner_id, kind, amount_cents, occurred_on, category, description, account_id) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [personal, A.id, kind, kind === "expense" ? -cents : cents, day(offset), category, description, account]);
  const here = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7);
  await money(-0, 5000, "Saúde", "Farmácia São João");
  await money(0, 12000, "Mercado", "Supermercado");
  await money(0, 3000, "Transporte", "Uber");
  await money(0, 2000, "Lazer", "Cinema");
  await money(0, 800000, "Salário", "Salário", "income");
  for (const [offset, cents] of [[-35, 40000], [-65, 25000], [-95, 31000]]) await money(offset, cents, "Mercado", "Compras do mês");
  await a.goto(`${APP}/hoje`);
  await main.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();

  // ---------- busca ----------
  await a.getByRole("link", { name: "Buscar", exact: true }).first().click();
  await a.waitForURL(`${APP}/busca`);
  const box = a.getByLabel("O que você procura?");
  await until(async () => box.evaluate((el) => el === document.activeElement), "o cursor já está na busca");
  await main.getByText("Escreva pelo menos 2 letras.").waitFor();
  await box.fill("p");
  await main.getByText("Escreva pelo menos 2 letras.").waitFor();
  await box.fill("PÃO");
  const group = (name) => main.getByRole("region", { name, exact: true });
  await group("Tarefas").getByText("Comprar pão", { exact: true }).waitFor();
  await group("Tarefas").getByText("feita", { exact: true }).waitFor();
  await group("Itens de lista").getByText("Pão de forma").waitFor();
  await group("Itens de lista").getByText("Mercado", { exact: true }).first().waitFor();
  check((await group("Hábitos e metas").count()) === 0, "só o que combina");
  await box.fill("capitulo ler");
  await group("Hábitos e metas").getByText("Ler um capítulo").waitFor();
  await box.fill("supino");
  await group("Fichas de treino").getByText("Treino A").waitFor();
  await group("Exercícios").getByText("Supino reto com barra").waitFor();
  await box.fill("xyzxyz");
  await main.getByText("Nada encontrado.", { exact: false }).waitFor();
  await box.fill("farmacia");
  await group("Lançamentos").getByText("Farmácia São João").waitFor();
  await group("Lançamentos").getByText("R$ 50,00", { exact: false }).waitFor();
  await shot("busca");
  step("a busca acha tarefas, hábitos, itens, fichas, exercícios e lançamentos, sem ligar para acento");

  // O resultado leva para o lugar certo, já filtrado.
  await group("Lançamentos").getByRole("link", { name: /Farmácia São João/ }).click();
  await a.waitForURL(new RegExp(`/dinheiro/lancamentos\\?mes=${here}&q=farmacia`));
  await main.getByText("Mostrando 1 de 5 lançamentos.", { exact: false }).waitFor();
  check((await main.getByText("Uber").count()) === 0, "só o que combina na lista");
  await a.goto(`${APP}/busca`);
  await a.getByLabel("O que você procura?").fill("supino");
  await group("Exercícios").getByRole("link", { name: /Supino reto com barra/ }).click();
  await a.waitForURL(/\/treinos\/exercicios\?busca=/);
  await until(async () => (await main.getByLabel("Buscar exercício").inputValue()) === "Supino reto com barra", "abre já filtrado");
  step("cada resultado leva para a tela certa, já filtrado");

  // ---------- busca sem internet ----------
  await a.goto(`${APP}/busca`);
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/busca"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await a.getByLabel("O que você procura?").fill("pao");
  await group("Itens de lista").getByText("Pão de forma").waitFor();
  await a.getByLabel("O que você procura?").fill("farmacia");
  await main.getByText("Os lançamentos só aparecem na busca com internet.").waitFor();
  await a.context().setOffline(false);
  step("sem internet a busca segue com o que está no aparelho e avisa dos lançamentos");

  // ---------- filtros de tarefas e listas ----------
  await a.goto(`${APP}/tarefas`);
  const filter = a.getByLabel("Buscar nas tarefas");
  await filter.waitFor();
  await main.getByText("Comprar presente da Ana", { exact: true }).waitFor();
  await filter.fill("comprar");
  await until(async () => (await main.getByText("Mandar e-mail para o contador", { exact: true }).count()) === 0, "filtrou por texto");
  await main.getByText("Comprar pão", { exact: true }).waitFor();
  await a.getByLabel("Mostrar", { exact: true }).selectOption({ label: "Só abertas" });
  await until(async () => (await main.getByText("Comprar pão", { exact: true }).count()) === 0, "só abertas");
  await main.getByText("Comprar presente da Ana", { exact: true }).waitFor();
  await filter.fill("nada disso");
  await main.getByText("Nenhuma tarefa com esse filtro.").waitFor();
  await filter.fill("");
  await a.getByLabel("Mostrar", { exact: true }).selectOption({ label: "Abertas e feitas hoje" });
  await main.getByText("Mandar e-mail para o contador", { exact: true }).waitFor();
  await a.goto(`${APP}/listas`);
  const listFilter = a.getByLabel("Buscar nesta lista");
  await listFilter.fill("pao");
  await until(async () => (await main.getByText("Leite", { exact: true }).count()) === 0, "filtrou a lista");
  await main.getByText("Pão sírio", { exact: true }).waitFor();
  check((await main.getByText("Faltam 5 itens").count()) === 1, "o total continua sendo da lista toda");
  await listFilter.fill("zzz");
  await main.getByText("Nenhum item com esse texto.").waitFor();
  step("tarefas e listas têm busca por texto, e a de tarefas também por situação");

  // ---------- Lançamentos: gráficos e filtros ----------
  await a.goto(`${APP}/dinheiro/lancamentos`);
  const charts = main.getByRole("region", { name: "Gráficos de gastos" });
  await charts.waitFor();
  const categories = charts.getByRole("list", { name: "Gastos por categoria" });
  check((await categories.getByRole("listitem").count()) === 4, "quatro categorias");
  await categories.getByRole("listitem").first().getByText("Mercado", { exact: true }).waitFor();
  await categories.getByText("55%", { exact: false }).waitFor();
  await charts.getByText("Total de gastos: R$ 220,00.").waitFor();
  const months = charts.getByRole("group", { name: /^Gastos nos últimos 6 meses/ });
  check((await months.getByRole("button").count()) === 6, "seis meses");
  check(/R\$ 220,00$/.test((await months.getByRole("button").last().getAttribute("aria-label")) ?? ""), "o mês atual soma os gastos");
  await charts.getByText("Ver em tabela").click();
  check((await charts.locator("table tbody tr").count()) === 6, "tabela com os seis meses");
  await shot("lancamentos-graficos");

  await main.getByText("Buscar e filtrar").click();
  await main.locator('form[method="get"]').getByLabel("Texto").fill("uber");
  await main.getByRole("button", { name: "Filtrar" }).click();
  await a.waitForURL(/q=uber/);
  await main.getByText("Mostrando 1 de 5 lançamentos.", { exact: false }).waitFor();
  await main.getByText("Buscar e filtrar (ativo)").waitFor();
  // O filtro acompanha a troca de mês.
  await a.getByRole("link", { name: "Mês anterior" }).click();
  await a.waitForURL(/mes=\d{4}-\d{2}/);
  check(a.url().includes("q=uber"), "o filtro continua no mês anterior: " + a.url());
  await main.getByText("Nenhum lançamento neste mês.").waitFor();
  await a.getByRole("link", { name: "Mês seguinte" }).click();
  await main.getByText("Mostrando 1 de 5 lançamentos.", { exact: false }).waitFor();
  await main.getByRole("link", { name: "Limpar filtros" }).click();
  await main.getByText("Mostrando", { exact: false }).waitFor({ state: "detached" });
  await a.goto(`${APP}/dinheiro/lancamentos`);
  await main.getByText("Buscar e filtrar").click();
  await main.locator('form[method="get"]').getByLabel("Tipo").selectOption({ label: "Receitas" });
  await main.getByRole("button", { name: "Filtrar" }).click();
  await main.getByText("Mostrando 1 de 5 lançamentos.", { exact: false }).waitFor();
  await main.locator('form[method="get"]').getByLabel("Tipo").selectOption({ label: "Todos" });
  await main.locator('form[method="get"]').getByLabel("Categoria").selectOption({ label: "Saúde" });
  await main.locator('form[method="get"]').getByLabel("Conta").selectOption({ label: "Banco" });
  await main.getByRole("button", { name: "Filtrar" }).click();
  await main.getByText("Mostrando 1 de 5 lançamentos.", { exact: false }).waitFor();
  await a.goto(`${APP}/dinheiro/lancamentos?tipo=lixo&conta=nao-e-id&q=%20`);
  check((await main.getByText("Mostrando").count()) === 0, "parâmetros inválidos são ignorados");
  step("Lançamentos mostra para onde foi o dinheiro e filtra por texto, tipo, categoria e conta");

  // ---------- celular pequeno e computador ----------
  await a.setViewportSize({ width: 360, height: 780 });
  for (const path of ["/busca", "/dinheiro/lancamentos", "/hoje", "/tarefas"]) {
    await a.goto(`${APP}${path}`);
    await main.getByRole("heading").first().waitFor();
    await a.waitForTimeout(500);
    check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, `cabe em 360 px: ${path}`);
  }
  await shot("hoje-360", a, false);
  await a.setViewportSize({ width: 1280, height: 860 });
  await a.goto(`${APP}/hoje`);
  await a.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Buscar" }).click();
  await a.waitForURL(`${APP}/busca`);
  await shot("busca-computador", a, false);
  step("tudo cabe no celular pequeno, e no computador a busca fica no menu");
});
