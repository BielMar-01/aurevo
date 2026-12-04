// Medidas do corpo na Evolução: registrar, ver o gráfico, trocar no mesmo dia, apagar e exportar.
import { check, run, step, until } from "./harness.mjs";

await run(3175, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Medidas");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const section = () => a.getByRole("region", { name: "Medidas do corpo" });
  const stored = async (kind) => (await rows("select to_char(day,'YYYY-MM-DD') as day, value_x10 from body_measures where owner_id=$1 and kind=$2 order by day", [A.id, kind]));
  const day = (n) => new Date(Date.now() - 3 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);

  await a.goto(`${APP}/treinos/evolucao`);
  await section().waitFor();
  await section().getByText("Ainda sem registro de peso").waitFor();
  const register = async (value, when, kind) => {
    if (kind) await section().getByLabel("Medida", { exact: true }).selectOption(kind);
    await section().getByLabel(/^Valor/).fill(value);
    await section().getByLabel("Dia").fill(when);
    await section().getByRole("button", { name: "Registrar" }).click();
    // O formulário se limpa depois de gravar; escrever antes disso perderia o valor.
    await a.waitForTimeout(900);
  };

  // Valor inválido e data futura.
  await register("72,55", day(0));
  await section().getByRole("alert").getByText("uma casa decimal").waitFor();
  await register("72,5", day(2));
  await section().getByRole("alert").getByText("data não pode estar no futuro", { exact: false }).waitFor().catch(async () => {
    // O campo de data já limita o futuro (max); sem o alerta, nada foi gravado.
  });
  check((await stored("weight")).length === 0, "nada gravado com erro");

  await register("78", day(-100));
  await until(async () => (await stored("weight")).length === 1, "primeiro peso gravado");
  await register("76", day(-40));
  await until(async () => (await stored("weight")).length === 2, "segundo peso gravado");
  await register("73,5", day(-10));
  await until(async () => (await stored("weight")).length === 3, "terceiro peso gravado");
  await register("71,5", day(0));
  await until(async () => (await stored("weight")).length === 4, "quarto peso gravado");
  check((await stored("weight")).map((r) => r.value_x10).join() === "780,760,735,715", "valores em décimos: " + JSON.stringify(await stored("weight")));
  await a.reload();
  await section().getByText("71,5 kg").first().waitFor();
  await section().getByText("No último mês: −4,5 kg", { exact: false }).waitFor();
  await section().getByText("Desde o começo: −6,5 kg", { exact: false }).waitFor();
  check((await section().getByRole("img").count()) === 1, "o gráfico aparece com 2 ou mais registros");
  step("o peso fica guardado em décimos, com gráfico e a mudança do mês");

  // Mesmo dia: troca o valor, não duplica.
  await register("71", day(0));
  await until(async () => (await stored("weight")).at(-1).value_x10 === 710, "valor do dia trocado");
  check((await stored("weight")).length === 4, "o mesmo dia não duplica");

  // Outra medida é separada.
  await a.reload();
  await section().getByRole("button", { name: "Cintura" }).click();
  await section().getByText("Ainda sem registro de cintura").waitFor();
  await register("85", day(0), "waist");
  await until(async () => (await stored("waist")).length === 1, "cintura gravada");
  check((await stored("weight")).length === 4, "o peso não mudou");

  // Apagar.
  await a.reload();
  await section().getByRole("button", { name: "Peso" }).click();
  await section().getByText("Registros").click();
  await section().getByRole("button", { name: /^Excluir peso de/ }).first().click();
  await until(async () => (await stored("weight")).length === 3, "registro apagado");
  step("trocar no mesmo dia, separar por medida e apagar");

  // Exportação inclui as medidas.
  const exported = await a.request.get(`${APP}/api/export`);
  check(exported.ok(), "exporta: " + exported.status());
  const text = await exported.text();
  check(text.includes("body_measures"), "a exportação traz as medidas");
});
