// Montar uma rotina: cria de uma vez as tarefas repetidas de uma parte do dia.
import { check, run, step, until } from "./harness.mjs";

await run(3178, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Rotinas");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const tasks = () => rows("select title, data, due_at from items where owner_id=$1 and kind='task' and deleted_at is null order by title", [A.id]);

  await a.goto(`${APP}/tarefas`);
  await a.getByRole("link", { name: "Montar uma rotina de manhã, tarde ou noite" }).click();
  await a.waitForURL(`${APP}/tarefas/rotinas`);
  const lines = a.getByLabel("O que entra na rotina");
  check((await lines.inputValue()).includes("Arrumar a cama"), "começa com o modelo da manhã");
  await a.getByText("4 tarefas para criar").waitFor();
  await a.getByText("Configurações → Períodos do dia").waitFor();

  // Trocar de parte do dia traz o modelo dela; o que a pessoa escreveu fica.
  await a.getByLabel("Parte do dia").selectOption("evening");
  check((await lines.inputValue()).includes("Desligar as telas"), "o modelo da noite entra no lugar");
  await lines.fill("- Guardar a roupa\n\nRegar as plantas\nguardar a roupa");
  await a.getByLabel("Parte do dia").selectOption("morning");
  check((await lines.inputValue()).startsWith("- Guardar a roupa"), "o texto escrito não é trocado");
  await a.getByText("2 tarefas para criar").waitFor();

  await a.getByLabel("Parte do dia").selectOption("evening");
  await a.getByLabel("Em quais dias").selectOption("weekdays");
  await a.getByRole("button", { name: "Criar a rotina" }).click();
  await a.waitForURL(`${APP}/tarefas`);
  await until(async () => (await tasks()).length === 2, "duas tarefas criadas");
  const made = await tasks();
  check(made.every((t) => t.data.period === "evening" && t.data.repeat === "weekly" && t.data.weekdays.join() === "1,2,3,4,5"), "noite, toda semana, de segunda a sexta: " + JSON.stringify(made.map((t) => t.data)));
  check(made.every((t) => [1, 2, 3, 4, 5].includes(new Date(new Date(t.due_at).getTime() - 3 * 3600e3).getUTCDay())), "a primeira vez cai num dia útil");
  step("a rotina vira uma tarefa repetida por linha, na parte do dia e nos dias escolhidos");

  // Todos os dias, com o modelo.
  await a.goto(`${APP}/tarefas/rotinas`);
  await a.getByRole("button", { name: "Criar a rotina" }).click();
  await a.waitForURL(`${APP}/tarefas`);
  await until(async () => (await tasks()).length === 6, "mais quatro tarefas");
  const daily = (await tasks()).filter((t) => t.data.period === "morning");
  check(daily.length === 4 && daily.every((t) => t.data.repeat === "daily" && t.data.weekdays === undefined), "manhã, todo dia");
  step("o modelo da manhã cria quatro tarefas diárias");
});
