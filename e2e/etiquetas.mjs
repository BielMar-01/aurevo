// Etiquetas e etapas de uma tarefa: criar, marcar etapas, filtrar, editar e achar na busca.
import { check, run, step, until } from "./harness.mjs";
import { closeModal, historySettled, openTask, taskModal } from "./modals.mjs";

await run(3177, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Etiquetas");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");
  const saved = async (title) => (await rows("select data from items where owner_id=$1 and title=$2 and deleted_at is null", [A.id, title]))[0]?.data;

  // ---------- criar ----------
  await a.goto(`${APP}/tarefas`);
  let form = await taskModal(a);
  await form.getByLabel("O que precisa fazer").fill("Pintar a sala");
  await form.getByLabel("Etiquetas (opcional)").fill("Casa, #Saúde, casa");
  await form.getByLabel("Etapas (opcional)").fill("Comprar a tinta\nLixar a parede\n\nPintar");
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Pintar a sala")) !== undefined, "tarefa criada");
  const data = await saved("Pintar a sala");
  check(JSON.stringify(data.tags) === JSON.stringify(["casa", "saúde"]), "etiquetas limpas: " + JSON.stringify(data.tags));
  check(data.steps.length === 3 && data.steps.every((s) => !s.done), "três etapas abertas: " + JSON.stringify(data.steps));
  form = await taskModal(a);
  await form.getByLabel("O que precisa fazer").fill("Pagar o IPTU");
  await form.getByLabel("Etiquetas (opcional)").fill("dinheiro");
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Pagar o IPTU")) !== undefined, "segunda tarefa criada");
  await closeModal(a);
  await main.getByText("0 de 3 etapas").waitFor();
  step("a tarefa guarda as etiquetas limpas e as etapas");

  // ---------- marcar etapas ----------
  await openTask(a, "Pintar a sala");
  const dialog = a.getByRole("dialog").last();
  await dialog.getByLabel("Lixar a parede").click();
  await until(async () => (await saved("Pintar a sala")).steps.filter((s) => s.done).map((s) => s.title).join() === "Lixar a parede", "etapa gravada");
  await dialog.getByLabel("Comprar a tinta").click();
  await until(async () => (await saved("Pintar a sala")).steps.filter((s) => s.done).length === 2, "duas etapas gravadas");
  await dialog.getByLabel("Lixar a parede").click();
  await until(async () => (await saved("Pintar a sala")).steps.filter((s) => s.done).length === 1, "etapa desmarcada");
  await closeModal(a);
  await main.getByText("1 de 3 etapas").waitFor();
  step("marcar e desmarcar etapas grava só a etapa e mostra o andamento");

  // ---------- editar: o feito continua feito ----------
  await openTask(a, "Pintar a sala");
  await a.getByRole("button", { name: "Editar: Pintar a sala" }).click();
  const edit = a.getByRole("dialog").last();
  await edit.getByLabel("Etapas (opcional)").fill("Comprar a tinta\nPintar\nLimpar tudo");
  await edit.getByLabel("Etiquetas (opcional)").fill("casa");
  await edit.getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await saved("Pintar a sala")).steps.length === 3 && (await saved("Pintar a sala")).tags.length === 1, "edição gravada");
  const after = (await saved("Pintar a sala")).steps;
  check(after[0].title === "Comprar a tinta" && after[0].done === true, "a etapa que não mudou continua feita: " + JSON.stringify(after));
  check(after.slice(1).every((s) => !s.done), "as outras estão abertas");
  step("editar mantém o que já estava feito");

  // ---------- repetição e etapas não combinam ----------
  await closeModal(a);
  await historySettled(a);
  form = await taskModal(a);
  await form.getByLabel("O que precisa fazer").fill("Regar plantas");
  await form.getByLabel("Etapas (opcional)").fill("Sala");
  await form.getByLabel("Repetir").selectOption("daily");
  check((await form.getByLabel("Etapas (opcional)").count()) === 0, "com repetição, o campo de etapas some");
  await form.getByText("Etapas não combinam com tarefa que se repete").waitFor();
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Regar plantas")) !== undefined, "repetida criada");
  check((await saved("Regar plantas")).steps === undefined, "sem etapas na que repete");
  await closeModal(a);
  step("tarefa que se repete não leva etapas");

  // ---------- filtro e busca ----------
  await a.goto(`${APP}/tarefas`);
  const filter = main.getByRole("group", { name: "Filtrar por etiqueta" });
  await filter.waitFor();
  await filter.getByRole("button", { name: "#dinheiro" }).click();
  await main.getByText("Pagar o IPTU").first().waitFor();
  check((await main.getByText("Pintar a sala").count()) === 0, "o filtro esconde o que não tem a etiqueta");
  await filter.getByRole("button", { name: "#dinheiro" }).click();
  await main.getByText("Pintar a sala").first().waitFor();
  await a.goto(`${APP}/busca`);
  await a.getByLabel("O que você procura?").fill("dinheiro");
  await a.getByRole("region", { name: "Tarefas" }).getByText("Pagar o IPTU").waitFor();
  step("filtrar por etiqueta e achar pela busca");
});
