// Lembrete por hábito: horário escolhido no formulário, guardado e editável.
import { check, run, step, until } from "./harness.mjs";
import { closeModal, habitModal } from "./modals.mjs";

await run(3172, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Lembretes");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const saved = async (title) => (await rows("select data from items where owner_id=$1 and title=$2 and deleted_at is null", [A.id, title]))[0]?.data;

  // ---------- criar com lembrete ----------
  await a.goto(`${APP}/hoje`);
  let form = await habitModal(a);
  check((await form.getByLabel("Lembrar às (opcional)").count()) === 1, "o campo existe no hábito");
  await form.getByText("avisos ativados").waitFor();
  await form.getByLabel("Nome").fill("Tomar remédio");
  await form.getByLabel("Lembrar às (opcional)").fill("08:15");
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Tomar remédio"))?.reminder === "08:15", "lembrete gravado: " + JSON.stringify(await saved("Tomar remédio")));
  form = await habitModal(a);
  await form.getByLabel("Nome").fill("Sem lembrete");
  await form.getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await saved("Sem lembrete")) !== undefined, "hábito sem lembrete criado");
  check((await saved("Sem lembrete")).reminder === undefined, "sem horário, sem lembrete");
  await closeModal(a);
  step("o lembrete é opcional e fica guardado no hábito");

  // ---------- editar ----------
  await a.goto(`${APP}/habitos`);
  await a.getByRole("button", { name: "Editar hábito: Tomar remédio" }).click();
  const edit = a.getByRole("dialog").last();
  check((await edit.getByLabel("Lembrar às (opcional)").inputValue()) === "08:15", "o horário vem preenchido");
  await edit.getByLabel("Lembrar às (opcional)").fill("21:00");
  await edit.getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await saved("Tomar remédio"))?.reminder === "21:00", "horário trocado");
  await a.getByRole("button", { name: "Editar hábito: Tomar remédio" }).click();
  await a.getByRole("dialog").last().getByLabel("Lembrar às (opcional)").fill("");
  await a.getByRole("dialog").last().getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await saved("Tomar remédio"))?.reminder === undefined, "lembrete removido");
  step("dá para trocar e tirar o lembrete");
});
