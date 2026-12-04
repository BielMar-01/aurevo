// Resumo do fim do dia nas preferências de avisos: começa desligado, grava a hora e volta com ela.
import { check, run, section, step } from "./harness.mjs";

await run(3176, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Resumo");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  await a.goto(`${APP}/avisos`);
  const prefs = section(a, "O que avisar");
  const select = prefs.getByLabel("Resumo do fim do dia");
  check((await select.inputValue()) === "", "começa desligado");
  await select.selectOption("20");
  await prefs.getByRole("button", { name: "Salvar preferências" }).click();
  await prefs.getByText("Preferências salvas.").waitFor();
  check((await rows("select day_summary_hour h from notification_settings where user_id=$1", [A.id]))[0].h === 20, "20h gravado");
  await a.reload();
  check((await select.inputValue()) === "20", "volta com 20h");
  await select.selectOption("");
  await prefs.getByRole("button", { name: "Salvar preferências" }).click();
  await prefs.getByText("Preferências salvas.").waitFor();
  check((await rows("select day_summary_hour h from notification_settings where user_id=$1", [A.id]))[0].h === null, "desligar volta a null");
  step("o resumo do dia liga, escolhe a hora e desliga");
});
