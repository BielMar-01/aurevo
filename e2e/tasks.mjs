import { check, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, habitModal, historySettled, itemModal, openModal, taskModal, openTask } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const weekday = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
const NAMES = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

await run(3133, async ({ APP, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Rotina A");
  const B = await createUser("Teste Rotina B");
  const use = (page) => (state.current = page);
  const row = (page, title) => page.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
  const saved = (title) => rows(
    `select i.title, i.data, i.done_at is not null as done, i.deleted_at is not null as deleted, s.kind as space,
            to_char(i.due_at at time zone 'America/Sao_Paulo','YYYY-MM-DD') as due
       from items i join spaces s on s.id = i.space_id
      where i.title = $1 and (i.owner_id = $2 or i.owner_id = $3) order by i.due_at, i.created_at`,
    [title, A.id, B.id]);
  const one = async (title) => (await saved(title))[0];

  const a = await signedIn(A);
  await a.goto(`${APP}/tarefas`);
  const taskForm = a.getByRole("dialog", { name: "Nova tarefa" });
  const addButton = () => taskForm.getByRole("button", { name: "Adicionar" }).click();

  // ---------- dias da semana, intervalo e data final ----------
  const wanted = [weekday(day(1)), weekday(day(3))];
  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Academia");
  await taskForm.getByLabel("Repetir", { exact: true }).selectOption({ label: "Toda semana" });
  for (const d of wanted) await taskForm.getByText(NAMES[d], { exact: true }).click();
  await addButton();
  await until(async () => (await one("Academia"))?.data.weekdays?.length === 2, "gravada");
  const gym = await one("Academia");
  check(gym.due === day(1), `começa no primeiro dia escolhido: ${gym.due}`);
  await a.getByText("Repetem depois (1)").click();
  await row(a, "Academia").getByText(/Toda semana \(/).waitFor();
  await a.getByRole("button", { name: "Concluir: Academia" }).click();
  await until(async () => (await saved("Academia")).length === 2, "próxima");
  check((await saved("Academia"))[1].due === day(3), "próxima no outro dia escolhido");
  step("repete em dias escolhidos da semana e começa no primeiro deles");

  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Remédio");
  await taskForm.getByLabel("Repetir", { exact: true }).selectOption({ label: "Todo dia" });
  await taskForm.getByLabel("A cada quantos dias").fill("3");
  await taskForm.getByLabel("Repete até (opcional)").fill(day(3));
  await addButton();
  await row(a, "Remédio").getByText(/A cada 3 dias até/).waitFor();
  await a.getByRole("button", { name: "Concluir: Remédio" }).click();
  await until(async () => (await saved("Remédio")).length === 2, "uma próxima");
  await until(async () => (await saved("Remédio"))[1].due === day(3), "em 3 dias");
  await a.getByText(/Repetem depois \(/).waitFor();
  const openLater = async () => {
    const box = a.locator("details").filter({ has: a.locator("summary", { hasText: "Repetem depois" }) });
    if ((await box.getAttribute("open")) === null) await box.locator("summary").click();
  };
  await openLater();
  await row(a, "Remédio").filter({ hasText: "A cada 3 dias" }).getByRole("button", { name: "Concluir: Remédio" }).click();
  await a.waitForTimeout(2500);
  await until(async () => (await saved("Remédio")).every((t) => t.done), "todas concluídas");
  check((await saved("Remédio")).length === 2, "depois do fim não nasce outra");
  step("repete a cada N dias e para na data final");

  // ---------- editar e confirmar exclusão ----------
  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Ligar pro médico");
  await addButton();
  await row(a, "Ligar pro médico").waitFor();
  await openTask(a, "Ligar pro médico");
  await a.getByRole("button", { name: "Editar: Ligar pro médico" }).click();
  const panel = a.getByRole("dialog").last();
  await panel.getByLabel("Nome", { exact: true }).fill("Ligar para a médica");
  await panel.getByLabel("Data (opcional)").fill(day(0));
  await panel.getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await one("Ligar para a médica"))?.due === day(0), "editada");
  await row(a, "Ligar para a médica").getByText("hoje").waitFor();
  await closeModal(a);
  await openTask(a, "Ligar para a médica");
  await a.getByRole("button", { name: "Excluir: Ligar para a médica" }).click();
  await until(async () => (await one("Ligar para a médica")).deleted, "excluída");
  step("edita nome e data; excluir uma tarefa não pergunta");

  // ---------- hábitos ----------
  await a.goto(`${APP}/habitos`);
  const habits = section(a, "Rotina");
  const newHabit = a.getByRole("dialog", { name: "Novo hábito ou meta" });
  await (await habitModal(a)).getByLabel("Nome do hábito").fill("Ler");
  await newHabit.getByLabel("Frequência").selectOption({ label: "Algumas vezes por semana" });
  await newHabit.getByLabel("Quantas vezes por semana").fill("2");
  await newHabit.getByRole("button", { name: "Adicionar" }).click();
  await row(a, "Ler").getByText("0 de 2 nesta semana").waitFor();
  await a.getByRole("button", { name: "Marcar hoje: Ler" }).click();
  await row(a, "Ler").getByText("1 de 2 nesta semana").waitFor();
  await until(async () => (await one("Ler"))?.data.times_per_week === 2, "meta gravada");
  await a.getByRole("button", { name: "Editar hábito: Ler" }).click();
  const habitPanel = a.getByRole("dialog");
  await habitPanel.getByLabel("Nome", { exact: true }).fill("Ler 10 páginas");
  await habitPanel.getByLabel("Frequência").selectOption({ label: "Em dias da semana" });
  await habitPanel.getByRole("button", { name: "Salvar" }).click();
  await habitPanel.getByText("Escolha pelo menos um dia.").waitFor();
  await habitPanel.getByText(NAMES[weekday(day(1))], { exact: true }).click();
  await habitPanel.getByRole("button", { name: "Salvar" }).click();
  await row(a, "Ler 10 páginas").getByText(/Feito hoje/).waitFor();
  await until(async () => (await one("Ler 10 páginas"))?.data.weekdays?.length === 1, "meta trocada");
  check((await one("Ler 10 páginas")).data.times_per_week === undefined, "meta antiga sai");
  await a.getByRole("button", { name: "Excluir hábito: Ler 10 páginas" }).click();
  check(a.questions.at(-1).includes("sequência"), "avisa sobre a sequência");
  await until(async () => (await one("Ler 10 páginas")).deleted, "hábito excluído");
  step("hábito com meta semanal ou em dias escolhidos, com edição e confirmação");

  // ---------- responsável e rodízio ----------
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço da Família" }).click();
  const family = section(a, "Família");
  await family.getByRole("button", { name: "Convidar membro" }).click();
  const code = (await family.locator('p[data-invite="member"]').innerText()).trim();
  const b = await device();
  await b.goto(`${APP}/convite/${code}`);
  await b.waitForURL(`${APP}/entrar`);
  await submitLogin(b, B);
  await b.waitForURL(`${APP}/convite/${code}`);
  await b.getByRole("button", { name: "Entrar na Família" }).click();
  await b.waitForURL(`${APP}/espacos`);

  use(a);
  await a.goto(`${APP}/tarefas`);
  await a.reload();
  // Com a Família criada, o que é novo já nasce nela; a pessoa pode voltar para "Só você".
  await taskModal(a);
  await until(async () => (await taskForm.getByLabel("Quem vê", { exact: true }).inputValue()) === "family", "nasce na Família");
  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Lavar a louça");
  await taskForm.getByLabel("Quem vê", { exact: true }).selectOption({ label: "Só você" });
  await taskForm.getByLabel("Repetir", { exact: true }).selectOption({ label: "Todo dia" });
  check((await taskForm.getByLabel("Responsável").count()) === 0, "privada não tem responsável");
  await taskForm.getByLabel("Quem vê", { exact: true }).selectOption({ label: "Família" });
  check((await a.getByLabel("O que precisa fazer").inputValue()) === "Lavar a louça", "não perde o digitado");
  check((await taskForm.getByLabel("Repetir", { exact: true }).inputValue()) === "daily", "mantém a repetição");
  await taskForm.getByLabel("Responsável").selectOption({ label: "Você" });
  await taskForm.getByLabel("Revezar a cada repetição").check();
  await addButton();
  await row(a, "Lavar a louça").getByText("Sua vez").waitFor();
  await until(async () => (await one("Lavar a louça"))?.data.rotation?.length === 2, "rodízio gravado");
  use(b);
  await b.goto(`${APP}/tarefas`);
  await b.reload();
  await row(b, "Lavar a louça").getByText("Vez de Teste Rotina A").waitFor();
  await b.getByRole("button", { name: "Concluir: Lavar a louça" }).click();
  await until(async () => (await saved("Lavar a louça")).length === 2, "próxima do rodízio");
  check((await saved("Lavar a louça"))[1].data.assignee === B.id, "agora é a vez de B");
  await b.getByText("Repetem depois (1)").click();
  await row(b, "Lavar a louça").getByText("Sua vez").waitFor();
  if (SHOTS) await b.screenshot({ path: `${SHOTS}/rodizio.png`, fullPage: true });
  step("rodízio na Família passa a vez a cada repetição");

  // ---------- listas criadas ----------
  use(a);
  await a.goto(`${APP}/listas`);
  await a.getByRole("button", { name: "Da família", exact: true, pressed: true }).waitFor();
  await a.getByRole("button", { name: "Só minhas" }).click();
  await a.getByRole("button", { name: "Nova lista" }).click();
  await a.getByLabel("Nome da lista").fill("Farmácia");
  await a.getByLabel("Os itens podem ter preço").check();
  await a.getByRole("button", { name: "Criar lista" }).click();
  await a.getByRole("button", { name: "Farmácia (0)" }).waitFor();
  await (await itemModal(a)).getByLabel("Novo item").fill("Dipirona");
  await a.getByLabel("Quantidade (opcional)").fill("2 caixas");
  await a.getByLabel("Preço (opcional)").fill("12,50");
  await a.getByRole("dialog").getByRole("button", { name: "Adicionar", exact: true }).click();
  await row(a, "Dipirona").getByText("2 caixas").waitFor();
  await closeModal(a);
  await a.getByText("Falta 1 item · R$ 12,50 estimado").waitFor();
  await until(async () => (await one("Dipirona"))?.data.quantity === "2 caixas", "item gravado");
  await a.getByRole("button", { name: "Editar: Dipirona" }).click();
  const itemPanel = a.getByRole("dialog");
  await itemPanel.getByLabel("Nome", { exact: true }).fill("Dipirona gotas");
  await itemPanel.getByLabel("Quantidade (opcional)").fill("1 frasco");
  await itemPanel.getByRole("button", { name: "Salvar" }).click();
  await row(a, "Dipirona gotas").getByText("1 frasco").waitFor();
  await until(async () => (await one("Dipirona gotas"))?.data.price_cents === 1250, "preço preservado");
  step("cria lista com preço; item com quantidade pode ser editado");

  const listOptions = (page) => openModal(page, "Opções da lista", /^Opções: /);
  const options = await listOptions(a);
  await options.getByLabel("Novo nome").fill("Remédios");
  await options.getByRole("button", { name: "Renomear" }).click();
  await a.getByRole("button", { name: "Remédios (1)" }).waitFor();
  await options.getByRole("button", { name: "Compartilhar com a família: Remédios" }).click();
  await a.getByRole("button", { name: "Da família", exact: true, pressed: true }).waitFor();
  await until(async () => (await one("Dipirona gotas")).space === "family", "itens foram junto");
  await closeModal(a);
  use(b);
  await b.goto(`${APP}/listas#familia`);
  await b.reload();
  await b.getByRole("button", { name: "Remédios (1)" }).click();
  await row(b, "Dipirona gotas").getByText(/por Teste Rotina A/).waitFor();
  await (await itemModal(b)).getByLabel("Novo item").fill("Curativo");
  await b.getByRole("dialog").getByRole("button", { name: "Adicionar", exact: true }).click();
  await until(async () => (await one("Curativo"))?.space === "family", "B anota");
  await closeModal(b);
  const bOptions = await listOptions(b);
  check((await bOptions.getByRole("button", { name: "Excluir lista" }).count()) === 0, "B não exclui a lista de A");
  step("renomeia e compartilha a lista inteira; a outra pessoa anota, mas não exclui");

  use(a);
  await a.reload();
  await a.getByRole("button", { name: "Da família", exact: true }).click();
  await a.getByRole("button", { name: "Remédios (2)" }).click();
  await listOptions(a);
  await options.getByText("Há itens anotados por outra pessoa").waitFor();
  await options.getByRole("button", { name: "Excluir lista" }).click();
  check(a.questions.at(-1).includes("(2)"), "avisa quantos itens saem");
  await a.getByRole("button", { name: /^Remédios/ }).waitFor({ state: "detached" });
  await until(async () => (await one("Curativo")).deleted && (await one("Dipirona gotas")).deleted, "itens excluídos");
  step("excluir a lista avisa e leva os itens, inclusive os da outra pessoa");

  // ---------- sem rede ----------
  await a.goto(`${APP}/hoje`);
  await until(async () => a.evaluate(async () =>
    (await (await caches.open("aurevo-pages-v1")).keys()).some((r) => new URL(r.url).pathname === "/listas")), "tela guardada");
  await a.goto(`${APP}/listas`);
  await a.getByRole("button", { name: "Adicionar item", exact: true }).waitFor();
  await a.context().setOffline(true);
  await a.reload();
  await a.getByText("Sem conexão").first().waitFor();
  await a.getByRole("button", { name: "Só minhas" }).click();
  await a.getByRole("button", { name: "Nova lista" }).click();
  await a.getByLabel("Nome da lista").fill("Viagem");
  await a.getByRole("button", { name: "Criar lista" }).click();
  await a.getByRole("button", { name: "Viagem (0)" }).waitFor();
  await (await itemModal(a)).getByLabel("Novo item").fill("Passaporte");
  await a.getByRole("dialog").getByRole("button", { name: "Adicionar", exact: true }).click();
  await row(a, "Passaporte").waitFor();
  await closeModal(a);
  await a.getByRole("button", { name: "Editar: Passaporte" }).click();
  await a.getByRole("dialog").getByLabel("Quantidade (opcional)").fill("2");
  await a.getByRole("dialog").getByRole("button", { name: "Salvar", exact: true }).click();
  await row(a, "Passaporte").getByText("2", { exact: true }).waitFor();
  await historySettled(a);
  await a.reload();
  // Ao reabrir, a tela volta ao grupo padrão; a lista é só dela.
  await a.getByRole("button", { name: "Da família", exact: true, pressed: true }).waitFor();
  await a.getByRole("button", { name: "Só minhas" }).click();
  await a.getByRole("button", { name: "Viagem (1)" }).click();
  await row(a, "Passaporte").waitFor();
  await a.context().setOffline(false);
  await until(async () => (await one("Passaporte"))?.data.quantity === "2", "fila enviada");
  check((await saved("Passaporte")).length === 1, "sem duplicar");
  check((await a.getByText("Não consegui salvar").count()) === 0, "nada recusado");
  step("sem rede: cria lista, anota e edita; tudo sobe em ordem ao reconectar");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/listas-criadas.png`, fullPage: true });
});
