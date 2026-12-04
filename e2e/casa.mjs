// Casa e pets: cuidados viram tarefas repetidas com etiqueta; garantia avisa 30 dias antes.
import { check, run, step, until } from "./harness.mjs";

await run(3179, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Casa");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const tasks = () => rows("select title, data, due_at from items where owner_id=$1 and kind='task' and deleted_at is null order by title", [A.id]);
  const form = () => a.getByRole("form", { name: "Novo cuidado" });
  const future = (n) => new Date(Date.now() - 3 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);

  await a.goto(`${APP}/casa`);
  await form().waitFor();
  await a.getByText("Nenhum cuidado criado ainda").waitFor();

  // Casa: filtro de água, a cada 6 meses.
  await a.getByRole("button", { name: "Criar o cuidado" }).click();
  await until(async () => (await tasks()).length === 1, "tarefa da casa criada");
  let t = (await tasks())[0];
  check(t.title === "Trocar o filtro de água" && t.data.repeat === "monthly" && t.data.every === 6 && t.data.tags.join() === "casa", "casa: " + JSON.stringify(t));
  await a.getByRole("region", { name: "Cuidados em aberto" }).getByRole("button", { name: "Detalhes de Trocar o filtro" }).waitFor();
  step("o cuidado da casa vira tarefa repetida a cada 6 meses, com a etiqueta casa");

  // Pet: o nome vai ao título e vira etiqueta.
  await form().getByRole("button", { name: "Pet" }).click();
  await form().getByLabel("Nome do bicho").fill("Rex");
  await a.getByRole("button", { name: "Criar o cuidado" }).click();
  await until(async () => (await tasks()).length === 2, "tarefa do pet criada");
  t = (await tasks()).find((x) => x.title.includes("Rex"));
  check(t.title === "Vacina anual — Rex" && t.data.tags.join() === "pet,rex" && t.data.every === 12, "pet: " + JSON.stringify(t));
  step("o pet leva o nome no título e como etiqueta");

  // Garantia: exige o produto; avisa 30 dias antes do vencimento.
  await form().getByRole("button", { name: "Garantia" }).click();
  await form().getByLabel("A garantia vence em").fill(future(90));
  await a.getByRole("button", { name: "Criar o cuidado" }).click();
  await a.getByRole("alert").getByText("qual é o produto").waitFor();
  check((await tasks()).length === 2, "garantia sem produto não cria");
  await form().getByLabel("Produto").fill("Geladeira");
  await a.getByRole("button", { name: "Criar o cuidado" }).click();
  await until(async () => (await tasks()).length === 3, "garantia criada");
  t = (await tasks()).find((x) => x.title.startsWith("Garantia"));
  const due = new Date(new Date(t.due_at).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
  check(due === future(60) && t.data.repeat === undefined && t.data.tags.join() === "garantia", "garantia 30 dias antes: " + JSON.stringify([due, t.data]));
  step("a garantia avisa 30 dias antes de vencer e não repete");

  // Tarefa comum não entra na lista de cuidados.
  await a.reload();
  const list = a.getByRole("region", { name: "Cuidados em aberto" });
  await list.getByRole("button", { name: "Detalhes de Garantia de Geladeira" }).waitFor();
  await list.getByText("1 da casa · 1 de pets · 1 garantias").waitFor();
  step("a lista reúne casa, pets e garantias");
});
