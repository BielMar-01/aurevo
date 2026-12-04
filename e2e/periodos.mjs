// Bloco I: períodos do dia em tarefas e hábitos, ligados em Configurações.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { closeModal, habitModal, openTask, taskModal } from "./modals.mjs";

const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

await run(3167, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Períodos");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");
  const section = (name) => main.getByRole("region", { name, exact: true });
  const shot = async (name) => SHOTS && (await a.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }));
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  const add = (kind, title, data = {}, due = null) =>
    rows("insert into items (id, space_id, owner_id, kind, visibility, title, data, due_at) values ($1,$2,$3,$4,'private',$5,$6,$7)",
      [randomUUID(), personal, A.id, kind, title, JSON.stringify(data), due]);
  const at = (time) => `${today()}T${time}:00-03:00`;
  const saved = async (title) => (await rows("select data from items where owner_id=$1 and title=$2 and deleted_at is null", [A.id, title]))[0]?.data;

  await add("task", "Tarefa das 8", { time: "08:00" }, at("08:00"));
  await add("task", "Tarefa da noite", { period: "evening" });
  await add("task", "Tarefa solta");
  await add("habit", "Hábito da manhã", { period: "morning" });
  await add("habit", "Hábito solto");

  // ---------- desligado: tudo como sempre ----------
  await a.goto(`${APP}/configuracoes`);
  await main.getByRole("link", { name: /Períodos do dia/ }).click();
  await a.waitForURL(`${APP}/configuracoes/periodos`);
  check(await a.getByLabel("Do jeito de sempre (padrão)", { exact: false }).isChecked(), "o padrão é o de sempre");
  await a.goto(`${APP}/hoje`);
  await main.getByText("Tarefa das 8", { exact: true }).waitFor();
  check((await section("Manhã").count()) === 0 && (await section("Noite").count()) === 0, "sem seções com a opção desligada");
  let form = await taskModal(a);
  check((await form.getByLabel("Período do dia").count()) === 0, "o campo não aparece desligado");
  await closeModal(a);
  step("por padrão nada muda: sem seções e sem campo novo");

  // ---------- ligar ----------
  await a.goto(`${APP}/configuracoes/periodos`);
  await a.getByLabel("Separar por manhã, tarde e noite", { exact: false }).check();
  await a.getByRole("button", { name: "Salvar" }).click();
  await a.getByText("Escolha salva.").waitFor();
  check((await rows("select day_periods from profiles where id=$1", [A.id]))[0].day_periods === true, "gravado no perfil");
  await a.goto(`${APP}/hoje`);
  await section("Manhã").getByText("Tarefa das 8", { exact: true }).waitFor();
  await section("Manhã").getByText("Hábito da manhã", { exact: true }).waitFor();
  await section("Noite").getByText("Tarefa da noite", { exact: true }).waitFor();
  await section("Sem período").getByText("Tarefa solta", { exact: true }).waitFor();
  await section("Sem período").getByText("Hábito solto", { exact: true }).waitFor();
  const order = await main.locator("h3").allInnerTexts();
  const names = order.filter((t) => ["Manhã", "Tarde", "Noite", "Sem período"].includes(t.trim()));
  check(names.indexOf("Manhã") < names.indexOf("Noite") && names.at(-1) === "Sem período", "ordem do dia: " + names.join(","));
  await shot("periodos-hoje");
  await a.goto(`${APP}/tarefas`);
  await section("Manhã").getByText("Tarefa das 8", { exact: true }).waitFor();
  await a.goto(`${APP}/habitos`);
  await section("Manhã").getByText("Hábito da manhã", { exact: true }).waitFor();
  step("ligado: Hoje, Tarefas e Hábitos separam por período; a tarefa com horário cai sozinha na manhã");

  // ---------- criar e editar com período ----------
  await a.goto(`${APP}/hoje`);
  form = await taskModal(a);
  await form.getByLabel("O que precisa fazer").fill("Almoço com a Ana");
  await form.getByLabel("Período do dia").selectOption({ label: "Tarde (das 12h às 17h59)" });
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Almoço com a Ana"))?.period === "afternoon", "tarefa criada na tarde");
  await section("Tarde").getByText("Almoço com a Ana", { exact: true }).waitFor();
  form = await habitModal(a);
  await form.getByLabel("Nome").fill("Alongar à noite");
  await form.getByLabel("Período do dia").selectOption({ label: "Noite (a partir das 18h)" });
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Alongar à noite"))?.period === "evening", "hábito criado na noite");
  await section("Noite").getByText("Alongar à noite", { exact: true }).waitFor();

  await openTask(a, "Tarefa das 8");
  await a.getByRole("button", { name: "Editar: Tarefa das 8" }).click();
  const edit = a.getByRole("dialog").last();
  await edit.getByLabel("Período do dia").selectOption({ label: "Noite (a partir das 18h)" });
  await edit.getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await saved("Tarefa das 8"))?.period === "evening", "editada para a noite");
  await section("Noite").getByText("Tarefa das 8", { exact: true }).waitFor();
  check((await saved("Tarefa das 8")).time === "08:00", "o horário continua");
  step("criar e editar com período; o escolhido vale mais que o horário");

  // ---------- desligar não apaga ----------
  await a.goto(`${APP}/configuracoes/periodos`);
  await a.getByLabel("Do jeito de sempre (padrão)", { exact: false }).check();
  await a.getByRole("button", { name: "Salvar" }).click();
  await a.getByText("Escolha salva.").waitFor();
  await a.goto(`${APP}/hoje`);
  await main.getByText("Tarefa das 8", { exact: true }).waitFor();
  check((await section("Noite").count()) === 0, "sem seções de novo");
  await openTask(a, "Tarefa da noite");
  await a.getByRole("button", { name: "Editar: Tarefa da noite" }).click();
  const panel = a.getByRole("dialog").last();
  check((await panel.getByLabel("Período do dia").count()) === 0, "campo escondido");
  await panel.getByLabel("Nome", { exact: true }).fill("Tarefa da noite 2");
  await panel.getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await saved("Tarefa da noite 2"))?.period === "evening", "o período sobreviveu à edição");
  step("desligar volta ao jeito de sempre e não apaga o que foi escolhido");

  // ---------- outro aparelho ----------
  await rows("update profiles set day_periods = true where id=$1", [A.id]);
  await a.reload();
  await section("Manhã").getByText("Hábito da manhã", { exact: true }).waitFor();
  await a.setViewportSize({ width: 360, height: 780 });
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "cabe em 360 px");
  step("a escolha vem do perfil e vale em outro aparelho");
});
