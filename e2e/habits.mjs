// Telas de Tarefas e Hábitos, rastreador de metas e espaço padrão.
import { check, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, habitModal, itemModal, openModal, taskModal } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const br = (d) => d.split("-").reverse().join("/");

await run(3141, async ({ APP, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Hábito A");
  const B = await createUser("Teste Hábito B");
  const use = (page) => (state.current = page);
  const one = async (title) => (await rows(
    `select i.id, i.data, i.visibility, s.kind as space from items i join spaces s on s.id = i.space_id
      where i.title=$1 and i.owner_id in ($2,$3) and i.deleted_at is null`, [title, A.id, B.id]))[0];
  const amounts = async (title, user) => (await rows(
    `select h.day::text, h.amount from habit_checks h join items i on i.id=h.item_id
      where i.title=$1 and h.user_id=$2 order by h.day`, [title, user.id])).map((r) => `${r.day}=${r.amount}`);
  const card = (page, title) => page.getByRole("article", { name: title });
  const nav = (page) => page.getByRole("navigation", { name: "Principal" });
  const habitForm = (page) => page.getByRole("dialog", { name: "Novo hábito ou meta" });

  const a = await signedIn(A);

  // ---------- menu ----------
  for (const name of ["Hoje", "Tarefas", "Hábitos", "Dinheiro"]) await nav(a).getByRole("link", { name, exact: true }).waitFor();
  check((await a.getByRole("link", { name: "Assistente" }).count()) === 0, "Assistente sai do menu");
  check((await a.getByRole("link", { name: "Espaços", exact: true }).count()) === 1, "um só atalho para Espaços");
  check((await a.getByLabel("O que precisa fazer").count()) === 0, "Hoje é resumo, sem formulário");
  await nav(a).getByRole("link", { name: "Tarefas" }).click();
  await a.waitForURL(`${APP}/tarefas`);
  await a.getByRole("button", { name: "Nova tarefa", exact: true }).first().waitFor();
  await a.getByRole("navigation", { name: "Tarefas, listas e agenda" }).getByRole("link", { name: "Listas" }).click();
  await a.waitForURL(`${APP}/listas`);
  await a.getByRole("button", { name: "Adicionar item", exact: true }).waitFor();
  check((await nav(a).getByRole("link", { name: "Listas" }).getAttribute("aria-current")) === "page", "Listas tem o seu lugar no menu");
  step("menu novo: Tarefas com a aba Listas, Hábitos, e Espaços no topo");

  // ---------- casal ----------
  await a.getByRole("link", { name: "Espaços", exact: true }).click();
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

  // ---------- o exemplo pedido: 156 capítulos em 2027 ----------
  use(a);
  await a.goto(`${APP}/habitos`);
  await habitModal(a);
  await until(async () => (await habitForm(a).getByLabel("Quem vê").inputValue()) === "couple", "nasce no Casal");
  const createGoal = async (title, start, end, target) => {
    await (await habitModal(a)).getByLabel("Nome do hábito").fill(title);
    await habitForm(a).getByLabel("Como acompanhar").selectOption({ label: "Meta com quantidade e prazo" });
    await habitForm(a).getByLabel("Meta (quantidade)").fill(String(target));
    await habitForm(a).getByLabel("O que você conta (opcional)").fill("capítulos");
    await habitForm(a).getByLabel("Começa em").fill(start);
    await habitForm(a).getByLabel("Termina em").fill(end);
    await habitForm(a).getByRole("button", { name: "Adicionar" }).click();
  };
  await (await habitModal(a)).getByLabel("Nome do hábito").fill("Meta errada");
  await habitForm(a).getByLabel("Como acompanhar").selectOption({ label: "Meta com quantidade e prazo" });
  await habitForm(a).getByLabel("Meta (quantidade)").fill("10");
  await habitForm(a).getByLabel("Começa em").fill("2027-02-01");
  await habitForm(a).getByLabel("Termina em").fill("2027-01-01");
  await habitForm(a).getByRole("button", { name: "Adicionar" }).click();
  await habitForm(a).getByText("O fim vem antes do começo.").waitFor();
  check((await a.getByLabel("Nome do hábito").inputValue()) === "Meta errada", "não perde o digitado");

  await createGoal("Ler 1 capítulo", "2027-01-01", "2027-12-31", 156);
  const book = card(a, "Ler 1 capítulo");
  await book.getByText("de 156 capítulos").waitFor();
  await book.getByText("Começa em 01/01/2027. O ritmo será de cerca de 3 por semana.").waitFor();
  check((await book.getByRole("button", { name: /Somar 1/ }).count()) === 0, "antes de começar não há o que marcar");
  await until(async () => (await one("Ler 1 capítulo"))?.data.tracker?.target === 156, "meta gravada");
  const saved = await one("Ler 1 capítulo");
  check(saved.space === "couple" && saved.data.tracker.mode === "each" && saved.data.tracker.end === "2027-12-31", JSON.stringify(saved));
  step("cria a meta de 156 capítulos de 01/01/2027 a 31/12/2027, já no Casal");

  // ---------- registrar ----------
  await createGoal("Estudar inglês", day(-9), day(90), 100);
  const study = card(a, "Estudar inglês");
  await study.getByText(/Faltam 10 para alcançar o ritmo/).waitFor();
  await study.getByRole("button", { name: "Somar 1 hoje: Estudar inglês" }).click();
  await study.getByRole("button", { name: "Somar 1 hoje: Estudar inglês" }).click();
  await study.getByText("Hoje: 2").waitFor();
  await study.getByText("Calendário e outros dias").click();
  const past = day(-3);
  if (past.slice(0, 7) !== day(0).slice(0, 7)) await study.getByRole("button", { name: "Mês anterior" }).click();
  await study.getByRole("button", { name: `${br(past)}: sem marcação` }).click();
  await a.getByRole("dialog").getByLabel(`Quanto em ${br(past)}`).fill("11");
  await a.getByRole("dialog").getByRole("button", { name: "Salvar dia" }).click();
  await study.getByText(/3 à frente do ritmo/).waitFor();
  await study.getByRole("button", { name: `${br(past)}: feito 11` }).waitFor();
  check((await study.getByRole("progressbar").getAttribute("aria-valuenow")) === "13", "barra em 13");
  await until(async () => (await amounts("Estudar inglês", A)).join() === `${past}=11,${day(0)}=2`, "dias gravados");
  await study.getByRole("button", { name: "Tirar 1 de hoje: Estudar inglês" }).click();
  await study.getByText("Hoje: 1").waitFor();
  await until(async () => (await amounts("Estudar inglês", A)).at(-1) === `${day(0)}=1`, "corrigido");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/habitos.png`, fullPage: true });
  step("registra hoje e dias anteriores, corrige e mostra o ritmo");

  // ---------- compartilhado: cada um a sua, depois em conjunto ----------
  use(b);
  await b.goto(`${APP}/habitos`);
  const theirs = card(b, "Estudar inglês");
  await theirs.getByText("Teste Hábito A: 12 de 100").waitFor();
  await theirs.getByText("Cada pessoa tem a sua meta").waitFor();
  await theirs.getByRole("button", { name: "Somar 1 hoje: Estudar inglês" }).click();
  await theirs.getByText("Hoje: 1").waitFor();
  check((await theirs.getByRole("progressbar").getAttribute("aria-valuenow")) === "1", "B tem a sua contagem");
  check((await theirs.getByRole("button", { name: "Excluir hábito: Estudar inglês" }).count()) === 0, "B não exclui");
  await until(async () => (await amounts("Estudar inglês", B)).length === 1, "marcação de B");
  use(a);
  await a.reload();
  await study.getByText("Teste Hábito B: 1 de 100").waitFor();
  await study.getByRole("button", { name: "Editar hábito: Estudar inglês" }).click();
  const panel = a.getByRole("dialog");
  await panel.getByLabel("Como contar entre as pessoas").selectOption({ label: "Meta em conjunto (tudo soma)" });
  await panel.getByRole("button", { name: "Salvar" }).click();
  await study.getByText("Você: 12 · Teste Hábito B: 1").waitFor();
  await study.getByText("Meta em conjunto", { exact: true }).waitFor();
  await until(async () => (await study.getByRole("progressbar").getAttribute("aria-valuenow")) === "13", "soma 13");
  await until(async () => (await one("Estudar inglês")).data.tracker.mode === "joint", "modo gravado");
  use(b);
  await b.reload();
  await theirs.getByText("Você: 1 · Teste Hábito A: 12").waitFor();
  check((await theirs.getByRole("progressbar").getAttribute("aria-valuenow")) === "13", "B vê a mesma soma");
  step("cada pessoa com a sua meta ou em conjunto, escolhido no hábito");

  // ---------- hábito de marcar o dia e resumo de Hoje ----------
  use(a);
  await habitModal(a);
  await habitForm(a).getByLabel("Como acompanhar").selectOption({ label: "Marcar o dia" });
  await (await habitModal(a)).getByLabel("Nome do hábito").fill("Beber água");
  await habitForm(a).getByRole("button", { name: "Adicionar" }).click();
  const routine = section(a, "Rotina");
  await routine.getByText("Beber água").waitFor();
  await routine.getByLabel("Histórico de Beber água").click();
  const yesterday = day(-1);
  if (yesterday.slice(0, 7) !== day(0).slice(0, 7)) await routine.getByRole("button", { name: "Mês anterior" }).click();
  await routine.getByRole("button", { name: `${br(yesterday)}: sem marcação` }).click();
  await routine.getByRole("button", { name: `${br(yesterday)}: feito` }).waitFor();
  await until(async () => (await amounts("Beber água", A)).join() === `${yesterday}=1`, "ontem marcado");
  await nav(a).getByRole("link", { name: "Hoje" }).click();
  const today = section(a, "Hábitos de hoje");
  await today.getByText("13 de 100 capítulos · hoje: 1").waitFor();
  check((await today.getByText("Ler 1 capítulo").count()) === 0, "meta que não começou fica fora de Hoje");
  await today.getByRole("button", { name: "Marcar hoje: Beber água" }).click();
  await today.getByRole("button", { name: "Somar 1 hoje: Estudar inglês" }).click();
  await today.getByText("14 de 100 capítulos · hoje: 2").waitFor();
  await until(async () => (await amounts("Beber água", A)).length === 2, "marcado em Hoje");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/hoje.png`, fullPage: true });
  step("histórico do hábito simples e resumo de Hoje com metas em andamento");

  // ---------- sem rede ----------
  await a.goto(`${APP}/habitos`);
  await study.getByText("Hoje: 2").waitFor();
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/habitos"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await study.getByRole("button", { name: "Somar 1 hoje: Estudar inglês" }).click();
  await study.getByText("Hoje: 3").waitFor();
  await a.reload();
  await study.getByText("Hoje: 3").waitFor();
  check((await amounts("Estudar inglês", A)).at(-1) === `${day(0)}=2`, "nada enviado ainda");
  await nav(a).getByRole("link", { name: "Tarefas" }).click();
  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Mandar e-mail");
  await a.getByRole("dialog", { name: "Nova tarefa" }).getByRole("button", { name: "Adicionar" }).click();
  await a.getByText("Mandar e-mail", { exact: true }).waitFor();
  await a.context().setOffline(false);
  await until(async () => (await amounts("Estudar inglês", A)).at(-1) === `${day(0)}=3`, "enviado ao reconectar");
  await until(async () => (await one("Mandar e-mail"))?.space === "couple", "tarefa nasce no Casal, mesmo sem rede");
  step("sem rede: registra na meta, passa para Tarefas e envia tudo ao reconectar");

  // ---------- onde nasce o que é novo ----------
  await a.goto(`${APP}/configuracoes/novos-itens`);
  const choice = section(a, "O que é novo");
  check((await choice.getByLabel("Nasce em").inputValue()) === "couple", "padrão é o Casal");
  await choice.getByLabel("Nasce em").selectOption({ label: "Só você" });
  await choice.getByRole("button", { name: "Salvar escolha" }).click();
  await choice.getByText("Escolha salva.").waitFor();
  await until(async () => (await choice.getByLabel("Nasce em").inputValue()) === "personal", "mostra o que foi salvo");
  await a.goto(`${APP}/tarefas`);
  const taskForm = a.getByRole("dialog", { name: "Nova tarefa" });
  await taskModal(a);
  await until(async () => (await taskForm.getByLabel("Quem vê").inputValue()) === "", "agora nasce Só você");
  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Só minha");
  await taskForm.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await one("Só minha"))?.space === "personal", "privada");
  await a.goto(`${APP}/listas`);
  await a.getByRole("button", { name: "Só minhas", pressed: true }).waitFor();
  check((await one("Mandar e-mail")).space === "couple", "o que existia não muda");
  use(b);
  await b.goto(`${APP}/listas`);
  await b.getByRole("button", { name: "Do casal", pressed: true }).waitFor();
  await b.goto(`${APP}/tarefas`);
  await b.getByText("Mandar e-mail", { exact: true }).waitFor();
  check((await b.getByText("Só minha").count()) === 0, "B não vê o privado");
  step("cada pessoa escolhe onde nasce o que cria; o que já existia fica como estava");

  // ---------- excluir ----------
  use(a);
  await a.goto(`${APP}/habitos`);
  await a.getByRole("button", { name: "Excluir hábito: Estudar inglês" }).click();
  check(a.questions.at(-1).includes("sai para todos"), "avisa que sai para todos: " + a.questions.at(-1));
  await until(async () => !(await one("Estudar inglês")), "excluída");
  await card(a, "Estudar inglês").waitFor({ state: "detached" });
  if (SHOTS) {
    await a.setViewportSize({ width: 1280, height: 900 });
    await a.reload();
    await card(a, "Ler 1 capítulo").waitFor();
    await a.screenshot({ path: `${SHOTS}/habitos-desktop.png`, fullPage: true });
  }
  step("excluir a meta compartilhada avisa e tira para os dois");
});
