// Saúde leve: água, sono e humor do dia; trocar no mesmo dia, apagar, ser só da pessoa e exportar.
import { check, run, step, until } from "./harness.mjs";

await run(3176, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Saude");
  const B = await createUser("Teste Saude Outra");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const stored = (kind, user = A) => rows("select value from health_logs where owner_id=$1 and kind=$2", [user.id, kind]);

  await a.goto(`${APP}/saude`);
  await a.getByRole("region", { name: "Água" }).waitFor();
  const water = a.getByRole("region", { name: "Água" });
  await water.getByRole("button", { name: "Mais um copo" }).click();
  await until(async () => (await stored("water")).length === 1, "primeiro copo");
  await water.getByRole("button", { name: "Mais um copo" }).click();
  await water.getByRole("button", { name: "Mais um copo" }).click();
  await until(async () => (await stored("water"))[0]?.value === 3, "3 copos");
  await water.getByRole("button", { name: "Menos um copo" }).click();
  await until(async () => (await stored("water"))[0]?.value === 2, "2 copos");
  step("água soma e subtrai no mesmo dia, sem duplicar");

  const sleep = a.getByRole("region", { name: "Sono" });
  await sleep.getByLabel(/Horas dormidas/).fill("7,55");
  await sleep.getByRole("button", { name: "Registrar" }).click();
  await a.getByRole("alert").getByText("uma casa", { exact: false }).waitFor();
  check((await stored("sleep")).length === 0, "sono inválido não grava");
  await sleep.getByLabel(/Horas dormidas/).fill("7,5");
  await sleep.getByRole("button", { name: "Registrar" }).click();
  await until(async () => (await stored("sleep"))[0]?.value === 75, "sono em décimos");
  await sleep.getByText("7,5 h").first().waitFor();
  step("sono valida e guarda em décimos");

  const mood = a.getByRole("region", { name: "Humor" });
  await mood.getByRole("button", { name: "Bem", exact: true }).click();
  await until(async () => (await stored("mood"))[0]?.value === 4, "humor 4");
  await mood.getByRole("button", { name: "Muito mal" }).click();
  await until(async () => (await stored("mood"))[0]?.value === 1, "humor trocado");
  await a.reload();
  await water.getByText("2 copos").first().waitFor();
  check((await mood.getByRole("button", { name: "Muito mal" }).getAttribute("aria-pressed")) === "true", "humor lembrado");
  step("humor troca e volta ao recarregar");

  check((await stored("water", B)).length === 0, "a outra conta não ganhou nada");
  const b = await signedIn(B);
  await b.goto(`${APP}/saude`);
  await b.getByRole("region", { name: "Água" }).getByText("0 copos").first().waitFor();

  const exported = await a.request.get(`${APP}/api/export`);
  check((await exported.text()).includes("health_logs"), "a exportação traz a saúde");

  await a.getByRole("button", { name: "Limpar os registros de hoje" }).click();
  await until(async () => (await stored("water")).length === 0 && (await stored("mood")).length === 0, "limpou");
  step("só da própria pessoa, exporta e limpa");
});
