// Metas de vida: criar, ligar tarefa e hábito, somar dinheiro, concluir, isolar entre contas e exportar.
import { check, run, step, until } from "./harness.mjs";

await run(3180, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Metas");
  const B = await createUser("Teste Metas Outra");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const space = (await rows("select id from spaces where kind='personal' and owner_id=$1", [A.id]))[0].id;
  const t1 = (await rows("insert into items (space_id, owner_id, kind, title) values ($1,$2,'task','Reservar a passagem') returning id", [space, A.id]))[0].id;
  const t2 = (await rows("insert into items (space_id, owner_id, kind, title) values ($1,$2,'task','Tirar o passaporte') returning id", [space, A.id]))[0].id;
  await rows("insert into items (space_id, owner_id, kind, title) values ($1,$2,'habit','Caminhar 20 minutos')", [space, A.id]);
  const goals = () => rows("select * from life_goals where owner_id=$1", [A.id]);

  await a.goto(`${APP}/metas`);
  await a.getByText("Nenhuma meta em andamento").waitFor();
  const form = a.getByRole("region", { name: "Nova meta" });
  await form.getByLabel("Nome da meta").fill("Viajar em julho");
  await form.getByLabel(/Valor a juntar/).fill("abc");
  await form.getByRole("button", { name: "Criar a meta" }).click();
  await form.getByRole("alert").getByText("valor em reais").waitFor();
  check((await goals()).length === 0, "valor inválido não cria");
  await form.getByLabel(/Valor a juntar/).fill("1.000,00");
  await form.getByLabel(/Por que importa/).fill("Descansar");
  await form.getByRole("button", { name: "Criar a meta" }).click();
  await until(async () => (await goals()).length === 1, "meta criada");
  check(Number((await goals())[0].money_target_cents) === 100000, "meta de R$ 1.000 em centavos");
  step("a meta valida o valor e guarda em centavos");

  await a.reload();
  const goal = a.getByRole("region", { name: "Viajar em julho" });
  await goal.getByText("Ligar uma tarefa ou hábito").click();
  await goal.getByLabel("O que ligar").selectOption(t1);
  await goal.getByRole("button", { name: "Ligar à meta" }).click();
  await until(async () => (await rows("select 1 from life_goal_items where item_id=$1", [t1])).length === 1, "tarefa ligada");
  await a.reload();
  await goal.getByText("Ligar uma tarefa ou hábito").click();
  await goal.getByLabel("O que ligar").selectOption(t2);
  await goal.getByRole("button", { name: "Ligar à meta" }).click();
  await until(async () => (await rows("select 1 from life_goal_items")).length === 2, "segunda tarefa ligada");
  await rows("update items set done_at = now() where id=$1", [t2]);
  await a.reload();
  await goal.getByText("1 de 2 tarefas").waitFor();
  await goal.getByRole("progressbar").waitFor();
  check((await goal.getByRole("progressbar").getAttribute("aria-valuenow")) === "25", "25%: metade das tarefas e 0% do dinheiro");
  step("a tarefa feita e a pendente entram na conta");

  await goal.getByText("Guardei mais dinheiro").click();
  await goal.getByLabel("Quanto (R$)").fill("500,00");
  await goal.getByRole("button", { name: "Somar" }).click();
  await until(async () => Number((await goals())[0].money_saved_cents) === 50000, "R$ 500 somados");
  await a.reload();
  check((await goal.getByRole("progressbar").getAttribute("aria-valuenow")) === "50", "50%: metade das tarefas e metade do dinheiro");
  step("somar dinheiro muda o andamento");

  const b = await signedIn(B);
  await b.goto(`${APP}/metas`);
  await b.getByText("Nenhuma meta em andamento").waitFor();
  check((await b.getByRole("region", { name: "Viajar em julho" }).count()) === 0, "outra conta não vê a meta");

  const exported = await (await a.request.get(`${APP}/api/export`)).text();
  check(exported.includes("life_goals") && exported.includes("life_goal_items"), "a exportação traz as metas");

  await goal.getByRole("button", { name: "Tirar Reservar a passagem da meta" }).click();
  await until(async () => (await rows("select 1 from life_goal_items")).length === 1, "tarefa solta da meta");
  check((await rows("select 1 from items where id=$1", [t1])).length === 1, "a tarefa continua existindo");
  await goal.getByRole("button", { name: "Concluir a meta" }).click();
  await until(async () => Boolean((await goals())[0].done_at), "meta concluída");
  await a.reload();
  await a.getByRole("button", { name: /Ver as concluídas/ }).click();
  await a.getByRole("region", { name: "Viajar em julho" }).getByText("Concluída").waitFor();
  await a.getByRole("button", { name: "Excluir a meta Viajar em julho" }).click();
  await until(async () => (await goals()).length === 0, "meta excluída");
  check((await rows("select 1 from items where id=$1", [t2])).length === 1, "excluir a meta não apaga a tarefa");
  step("tirar, concluir e excluir sem mexer nas tarefas");
});
