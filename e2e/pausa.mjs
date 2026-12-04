// Pausa do hábito: escolhida no formulário, guardada, mostrada e editável.
import { check, run, step, until } from "./harness.mjs";
import { closeModal, habitModal } from "./modals.mjs";

await run(3173, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Pausa");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const saved = async (title) => (await rows("select data from items where owner_id=$1 and title=$2 and deleted_at is null", [A.id, title]))[0]?.data;
  const day = (n) => new Date(Date.now() - 3 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);

  await a.goto(`${APP}/hoje`);
  let form = await habitModal(a);
  await form.getByLabel("Nome").fill("Correr");
  await form.getByLabel("De", { exact: true }).fill(day(-1));
  await form.getByRole("button", { name: "Adicionar" }).click();
  await form.getByRole("alert").getByText("primeiro e o último dia").waitFor();
  await form.getByLabel("Até", { exact: true }).fill(day(5));
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Correr"))?.pause?.to === day(5), "pausa gravada: " + JSON.stringify(await saved("Correr")));
  form = await habitModal(a);
  await form.getByLabel("Nome").fill("Ler");
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Ler")) !== undefined, "hábito sem pausa criado");
  check((await saved("Ler")).pause === undefined, "sem datas, sem pausa");
  await closeModal(a);
  // Pausado some de Hoje; o outro continua.
  await a.reload();
  await a.getByText("Ler", { exact: true }).first().waitFor();
  check((await a.getByText("Correr", { exact: true }).count()) === 0, "o hábito pausado não aparece em Hoje");
  step("pausar esconde o hábito de Hoje");

  await a.goto(`${APP}/habitos`);
  await a.getByText("Em pausa até", { exact: false }).waitFor();
  await a.getByRole("button", { name: "Editar hábito: Correr" }).click();
  const edit = a.getByRole("dialog").last();
  await edit.getByLabel("Até", { exact: true }).fill(day(-2));
  await edit.getByRole("button", { name: "Salvar" }).click();
  await edit.getByRole("alert").getByText("antes do começo", { exact: false }).waitFor();
  await edit.getByLabel("De", { exact: true }).fill("");
  await edit.getByLabel("Até", { exact: true }).fill("");
  await edit.getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await saved("Correr"))?.pause === undefined, "pausa removida");
  await a.goto(`${APP}/hoje`);
  await a.getByText("Correr", { exact: true }).first().waitFor();
  step("tirar a pausa devolve o hábito a Hoje");
});
