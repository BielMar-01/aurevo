// Bloco 4: histórico do que é compartilhado, resumo da semana e preferências dos avisos novos.
import { readFileSync } from "node:fs";
import { closeModal, habitModal, itemModal, openModal, taskModal, openTask } from "./modals.mjs";
import { check, run, section, SHOTS, step, until } from "./harness.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);

await run(3145, async ({ APP, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Duo A");
  const B = await createUser("Teste Duo B");
  const C = await createUser("Teste Duo C");
  const use = (page) => (state.current = page);
  const row = (page, title) => page.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
  const log = async () => (await rows(
    "select actor_id, action, kind, title from activity_log where actor_id in ($1,$2) order by id", [A.id, B.id]))
    .map((r) => `${r.actor_id === A.id ? "A" : "B"} ${r.action} ${r.title}`);
  const logged = (line) => until(async () => (await log()).includes(line), "no histórico: " + line);

  const a = await signedIn(A);
  await a.goto(`${APP}/espacos`);
  check((await a.getByRole("link", { name: /Atividade/ }).count()) === 0, "sem espaço compartilhado, sem atividade");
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

  // ---------- B faz coisas compartilhadas e uma só para si ----------
  use(b);
  await b.goto(`${APP}/listas#casal`);
  const addItem = async (title) => {
    await (await itemModal(b)).getByLabel("Novo item").fill(title);
    await b.getByRole("button", { name: "Adicionar", exact: true }).click();
    await row(b, title).waitFor();
    await closeModal(b);
  };
  await addItem("Leite");
  await addItem("Pão");
  await b.goto(`${APP}/tarefas`);
  const addTask = async (page, title, { visibility, assignee, date, time } = {}) => {
    const form = await taskModal(page);
    await (await taskModal(page)).getByLabel("O que precisa fazer").fill(title);
    if (visibility !== undefined) await form.getByLabel("Quem vê").selectOption({ label: visibility });
    if (assignee) await form.getByLabel("Responsável").selectOption({ label: assignee });
    if (date) await form.getByLabel("Data (opcional)").fill(date);
    if (time) await form.getByLabel("Horário (opcional)").fill(time);
    await form.getByRole("button", { name: "Adicionar" }).click();
    await row(page, title).first().waitFor();
  };
  await addTask(b, "Buscar a encomenda", { visibility: "Casal", assignee: "Teste Duo A" });
  await addTask(b, "Chamar o encanador", { visibility: "Casal", date: day(2), time: "10:00" });
  await addTask(b, "Surpresa de aniversário", { visibility: "Só você" });
  await b.getByRole("button", { name: "Concluir: Chamar o encanador" }).click();
  await logged("B done Chamar o encanador");

  // ---------- histórico ----------
  use(a);
  await a.goto(`${APP}/espacos`);
  await a.getByRole("link", { name: /Atividade/ }).click();
  await a.waitForURL(`${APP}/espacos/atividade`);
  const main = a.getByRole("main");
  await main.getByText("Teste Duo B pôs 2 itens no Mercado").waitFor();
  await main.getByText("Pão, Leite").waitFor();
  await main.getByText("Teste Duo B deixou a tarefa “Buscar a encomenda” com você").waitFor();
  await main.getByText("Teste Duo B concluiu a tarefa “Chamar o encanador”").waitFor();
  check((await a.getByText("Surpresa de aniversário").count()) === 0, "o que é Só você não aparece");
  check(!(await log()).some((line) => line.includes("Surpresa")), "nem é gravado");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/atividade.png`, fullPage: true });
  step("histórico: quem fez o quê, agrupado, sem nada do que é Só você");

  use(b);
  await openTask(b, "Buscar a encomenda");
  await b.getByRole("button", { name: "Excluir: Buscar a encomenda" }).click();
  await b.getByRole("button", { name: "Desfazer" }).click();
  await row(b, "Buscar a encomenda").waitFor();
  await until(async () => (await rows("select 1 from items where owner_id=$1 and title='Buscar a encomenda' and deleted_at is null", [B.id])).length === 1, "restaurada");
  await b.goto(`${APP}/listas#casal`);
  await b.getByRole("button", { name: "Excluir: Pão" }).click();
  await logged("B deleted Pão");
  use(a);
  await a.reload();
  await main.getByText("Teste Duo B tirou “Pão” do Mercado").waitFor();
  check((await main.getByText(/excluiu a tarefa “Buscar a encomenda”/).count()) === 0, "o desfeito não aparece");
  step("exclusão desfeita não fica no histórico; a que valeu fica");

  use(b);
  await b.goto(`${APP}/tarefas`);
  await openTask(b, "Buscar a encomenda");
  await b.getByRole("button", { name: "Editar: Buscar a encomenda" }).click();
  await b.getByRole("dialog").last().getByRole("button", { name: /Deixar só para você/ }).click();
  await closeModal(b);
  await until(async () => !(await log()).some((line) => line.includes("Buscar a encomenda")), "saiu do histórico");
  use(a);
  await a.reload();
  await main.getByText("Teste Duo B tirou “Pão” do Mercado").waitFor();
  check((await a.getByText("Buscar a encomenda").count()) === 0, "virou Só você: some da tela do par");
  step("o que volta a ser Só você sai do histórico");

  const c = await signedIn(C);
  await c.goto(`${APP}/espacos/atividade`);
  await c.getByText("A atividade aparece quando você tiver um Casal ou uma Família.").waitFor();
  check((await c.getByText("Teste Duo B").count()) === 0, "de fora não vê nada");
  step("quem está de fora não vê o histórico");

  // ---------- resumo da semana ----------
  use(a);
  await a.goto(`${APP}/tarefas`);
  await addTask(a, "Pagar o aluguel", { visibility: "Só você", date: day(0) });
  await a.getByRole("button", { name: "Concluir: Pagar o aluguel" }).click();
  await addTask(a, "Levar o carro", { visibility: "Só você", date: day(-2) });
  await addTask(a, "Consulta", { visibility: "Só você", date: day(5), time: "14:30" });
  await addTask(a, "Muito depois", { visibility: "Só você", date: day(20) });
  await a.goto(`${APP}/habitos`);
  await habitModal(a);
  await (await habitModal(a)).getByLabel("Nome do hábito").fill("Ler 1 capítulo");
  const habitForm = a.getByRole("dialog", { name: "Novo hábito ou meta" });
  await habitForm.getByLabel("Como acompanhar").selectOption({ label: "Meta com quantidade e prazo" });
  await habitForm.getByLabel("Meta (quantidade)").fill("30");
  await habitForm.getByLabel("Começa em").fill(day(-3));
  await habitForm.getByLabel("Termina em").fill(day(26));
  await habitForm.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await rows("select 1 from items where owner_id=$1 and title='Ler 1 capítulo'", [A.id])).length === 1, "hábito criado");
  const [{ id: habit }] = await rows("select id from items where owner_id=$1 and title='Ler 1 capítulo'", [A.id]);
  await rows("insert into habit_checks (item_id, day, user_id, amount) values ($1,$2,$3,2), ($1,$4,$3,1)", [habit, day(0), A.id, day(-1)]);

  await a.goto(`${APP}/hoje`);
  await a.getByRole("link", { name: /Resumo da semana/ }).click();
  await a.waitForURL(`${APP}/resumo`);
  const list = (name) => a.getByRole("list", { name, exact: true });
  await list("Tarefas feitas").getByText("Pagar o aluguel").waitFor();
  await list("Tarefas feitas").getByText("Chamar o encanador").waitFor();
  await list("Hábitos da semana").getByText("2 de 7 dias").waitFor();
  await list("Hábitos da semana").getByText(/3/).first().waitFor();
  await list("Metas em andamento").getByText("3 de 30").waitFor();
  const upcoming = list("Próximas tarefas");
  await upcoming.getByText("Levar o carro").waitFor();
  await upcoming.getByText(/atrasada/).waitFor();
  await upcoming.getByText(/14h30/).waitFor();
  check((await upcoming.getByText("Muito depois").count()) === 0, "só os próximos 7 dias");
  await a.getByText("2 tarefas feitas e 2 marcações de hábitos").waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/resumo.png`, fullPage: true });
  step("resumo: o feito nos 7 dias, hábitos, metas e o que vem pela frente");

  await a.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/resumo"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await list("Tarefas feitas").getByText("Pagar o aluguel").waitFor();
  await a.getByText("As contas a vencer precisam de internet.").waitFor();
  await a.context().setOffline(false);
  step("o resumo abre sem internet, avisando que as contas precisam de rede");

  await a.goto(`${APP}/hoje`);
  check((await a.getByText("Chamar o encanador", { exact: true }).count()) === 1 && (await a.getByText("Muito depois").count()) === 0, "Hoje segue só com o dia");
  step("as telas do dia não passam a mostrar o que foi feito em outros dias");

  // ---------- preferências ----------
  await a.goto(`${APP}/avisos`);
  const prefs = section(a, "O que avisar");
  for (const label of ["Tarefas deixadas com você", "Novidades no que é compartilhado", "Resumo da semana"]) {
    check(await prefs.getByLabel(label, { exact: true }).isChecked(), "ligado por padrão: " + label);
  }
  await prefs.getByLabel("Novidades no que é compartilhado", { exact: true }).uncheck();
  await prefs.getByLabel("Resumo da semana no dia").selectOption({ label: "Sexta-feira" });
  await prefs.getByLabel("Resumo da semana às").selectOption("8");
  await prefs.getByRole("button", { name: "Salvar preferências" }).click();
  await prefs.getByText("Preferências salvas.").waitFor();
  const [saved] = await rows("select types_off, weekly_day, weekly_hour from notification_settings where user_id=$1", [A.id]);
  check(saved.types_off.join() === "activity" && saved.weekly_day === 5 && saved.weekly_hour === 8, "gravado: " + JSON.stringify(saved));
  await a.reload();
  check(!(await prefs.getByLabel("Novidades no que é compartilhado", { exact: true }).isChecked()), "continua desligado");
  check((await prefs.getByLabel("Resumo da semana no dia").inputValue()) === "5", "dia mantido");
  step("cada aviso novo desliga separado, e o dia e a hora do resumo são escolhidos");

  const exported = await (await a.request.get(`${APP}/api/export`)).json();
  check(Array.isArray(exported.activity_log) && exported.activity_log.every((r) => r.actor_id === A.id), "exporta só o próprio histórico");
  check(exported.activity_log.every((r) => r.title !== "Surpresa de aniversário"), "sem o privado do par");
  step("a cópia dos dados leva o próprio histórico");
});
