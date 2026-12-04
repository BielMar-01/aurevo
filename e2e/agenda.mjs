// Bloco E: Agenda, as tarefas e as metas vistas por dia.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { dialogsLeft } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);

await run(3163, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Agenda A");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");
  const dialog = () => a.getByRole("dialog").last();
  const shot = async (name, full = true) => SHOTS && (await a.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }));
  const tasks = () => rows("select title, due_at, data from items where owner_id=$1 and kind='task' and deleted_at is null order by created_at", [A.id]);
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  const group = (name) => main.getByRole("region", { name, exact: true });

  // ---------- como chegar ----------
  await a.goto(`${APP}/tarefas`);
  const tabs = main.getByRole("navigation", { name: "Tarefas, listas e agenda" });
  await tabs.getByRole("link", { name: "Agenda" }).click();
  await a.waitForURL(`${APP}/agenda`);
  await main.getByText("Nada com data nos próximos 30 dias.", { exact: false }).waitFor();
  check((await a.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Tarefas" }).getAttribute("aria-current")) !== null, "Tarefas continua marcada no menu");
  await a.setViewportSize({ width: 360, height: 780 });
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "três abas cabem em 360 px");
  await a.setViewportSize({ width: 390, height: 844 });
  step("a Agenda é uma aba de Tarefas e, vazia, explica o que fazer");

  // ---------- criar compromissos ----------
  await main.getByRole("button", { name: "Novo compromisso" }).click();
  check((await dialog().getByLabel("Data (opcional)").inputValue()) === day(0), "abre com hoje");
  await dialog().getByLabel("O que é").fill("Dentista");
  await dialog().getByLabel("Horário (opcional)").fill("14:30");
  await dialog().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await group("Hoje").getByText("Dentista", { exact: true }).waitFor();
  await group("Hoje").getByText("14h30", { exact: false }).first().waitFor();
  await main.getByRole("button", { name: "Novo compromisso" }).click();
  await dialog().getByLabel("O que é").fill("Reunião do condomínio");
  await dialog().getByLabel("Data (opcional)").fill(day(1));
  await dialog().getByLabel("Horário (opcional)").fill("09:00");
  await dialog().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await group("Amanhã").getByText("Reunião do condomínio", { exact: true }).waitFor();
  await until(async () => (await tasks()).length === 2, "gravados");
  const saved = (await tasks()).find((t) => t.title === "Dentista");
  check(saved.data.time === "14:30" && saved.due_at !== null, "com horário e data: " + JSON.stringify(saved.data));
  step("um compromisso é uma tarefa com data e horário, criada já com o dia certo");

  // ---------- atrasadas, metas e contas ----------
  const item = (kind, title, data = {}, due = null) => rows(
    "insert into items (space_id, owner_id, kind, visibility, title, data, due_at) values ($1,$2,$3,'private',$4,$5,$6)",
    [personal, A.id, kind, title, JSON.stringify(data), due]);
  await item("task", "Renovar documento", {}, `${day(-3)}T15:00:00-03:00`);
  await item("habit", "Ler 12 livros", { tracker: { target: 12, start: day(-60), end: day(6), mode: "each" } });
  await item("bill", "Internet", { amount_cents: 11990, category: "Moradia" }, `${day(2)}T12:00:00-03:00`);
  await a.reload();
  await group("Atrasadas").getByText("Renovar documento", { exact: true }).waitFor();
  await main.getByRole("list", { name: "Fim de metas" }).getByText("Ler 12 livros", { exact: false }).waitFor();
  await group("Contas a vencer").getByText("Internet").waitFor();
  await group("Contas a vencer").getByText("R$ 119,90").waitFor();
  await shot("agenda-lista");
  step("a lista mostra as atrasadas, o fim de uma meta e as contas a vencer");

  // ---------- concluir pela agenda ----------
  await group("Hoje").getByRole("button", { name: "Concluir: Dentista" }).click();
  await until(async () => (await rows("select done_at from items where owner_id=$1 and title='Dentista'", [A.id]))[0].done_at !== null, "concluída no banco");
  await group("Hoje").getByRole("button", { name: "Reabrir: Dentista" }).waitFor();
  step("a tarefa se conclui direto na agenda");

  // ---------- mês ----------
  await main.getByRole("button", { name: "Mês", exact: true }).click();
  const grid = main.getByRole("button", { name: /^\d+ de \w+/ });
  const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(`${day(0)}T12:00:00Z`));
  const todayNum = Number(day(0).slice(8));
  const cell = (n, name = monthName) => main.getByRole("button", { name: new RegExp(`^${n} de ${name}`) });
  check((await cell(todayNum).getAttribute("aria-pressed")) === "true", "hoje já vem aberto");
  await cell(todayNum).getAttribute("aria-label");
  check(/hoje/.test(await cell(todayNum).getAttribute("aria-label")) && /1 feita/.test(await cell(todayNum).getAttribute("aria-label")), "o dia diz o que tem: " + (await cell(todayNum).getAttribute("aria-label")));
  await group("Hoje").getByText("Dentista", { exact: true }).waitFor();
  const empty = Number(day(0).slice(8)) === 15 ? 16 : 15;
  if (day(0).slice(0, 7) === day(empty - todayNum).slice(0, 7)) {
    await cell(empty).click();
    await main.getByText("Nada marcado em", { exact: false }).waitFor();
  }
  // Abrir o dia de amanhã (se estiver no mesmo mês) e criar ali.
  const tomorrow = day(1);
  if (tomorrow.slice(0, 7) === day(0).slice(0, 7)) {
    await cell(Number(tomorrow.slice(8))).click();
    await group(new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${tomorrow}T12:00:00Z`)).replace(/^amanhã$/i, "Amanhã")).first().waitFor().catch(() => {});
    await main.getByText("Reunião do condomínio", { exact: true }).waitFor();
    await main.getByRole("button", { name: "Novo compromisso" }).click();
    check((await dialog().getByLabel("Data (opcional)").inputValue()) === tomorrow, "no mês, o formulário abre com o dia aberto");
    await dialog().getByRole("button", { name: "Fechar", exact: true }).click();
    await dialogsLeft(a, 0);
  }
  await shot("agenda-mes");
  await main.getByRole("button", { name: "Mês seguinte" }).click();
  await main.getByRole("heading", { level: 2 }).filter({ hasText: /\d{4}/ }).waitFor();
  await main.getByRole("button", { name: "Mês anterior" }).click();
  check((await cell(todayNum).count()) === 1, "voltou ao mês de hoje");
  step("a visão de mês marca os dias, abre o dia escolhido e cria um compromisso nele");

  // ---------- sem internet ----------
  await a.goto(`${APP}/agenda`);
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/agenda"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await group("Hoje").getByText("Dentista", { exact: true }).waitFor();
  await main.getByRole("button", { name: "Novo compromisso" }).click();
  await dialog().getByLabel("O que é").fill("Feito sem internet");
  await dialog().getByLabel("Data (opcional)").fill(day(3));
  await dialog().getByRole("button", { name: "Adicionar", exact: true }).click();
  await dialogsLeft(a, 0);
  await main.getByText("Feito sem internet", { exact: true }).waitFor();
  check((await tasks()).every((t) => t.title !== "Feito sem internet"), "ainda não subiu");
  await a.context().setOffline(false);
  await until(async () => (await tasks()).some((t) => t.title === "Feito sem internet"), "subiu ao voltar a internet");
  step("sem internet a agenda abre e aceita um compromisso, que sobe depois");

  // ---------- celular pequeno ----------
  await a.setViewportSize({ width: 360, height: 780 });
  for (const mode of ["Próximos dias", "Mês"]) {
    await main.getByRole("button", { name: mode, exact: true }).click();
    await a.waitForTimeout(400);
    check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, `cabe em 360 px: ${mode}`);
  }
  await shot("agenda-360", false);
  step("a agenda cabe no celular pequeno");
});
