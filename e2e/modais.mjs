// O comportamento dos modais de inclusão.
import { check, run, section, SHOTS, step, until } from "./harness.mjs";

await run(3147, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Modal A");
  const a = await signedIn(A);
  const dialog = () => a.getByRole("dialog");
  const plus = () => a.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: /^(Criar|Novo registro)$/ });
  const newExpense = async () => {
    await plus().click();
    await dialog().getByRole("button", { name: "Gasto", exact: true }).click();
  };
  const entries = () => rows("select kind, amount_cents::int cents from transactions where owner_id=$1 and deleted_at is null order by created_at", [A.id]);
  const gone = () => dialog().waitFor({ state: "detached" });

  // ---------- sem conta ainda ----------
  await a.goto(`${APP}/tarefas`);
  await newExpense();
  await dialog().getByText("Antes, lance").or(dialog().getByText("Antes de lançar, cadastre uma conta")).first().waitFor();
  check(a.url() === `${APP}/tarefas`, "o + não troca de tela");
  await a.keyboard.press("Escape");
  await gone();
  step("o + abre um modal por cima da tela atual, e Esc fecha");

  // ---------- conta pelo modal ----------
  await a.goto(`${APP}/dinheiro`);
  check((await a.getByLabel("Saldo de hoje", { exact: false }).count()) === 0, "nenhum formulário aberto na página");
  check((await a.getByRole("group", { name: "Lançar" }).count()) === 0, "sem conta, sem atalhos de lançamento");
  const opener = a.getByRole("button", { name: "Adicionar conta ou cartão", exact: true });
  await opener.click();
  await dialog().getByLabel("Nome", { exact: true }).waitFor();
  check(await dialog().getByLabel("Nome", { exact: true }).evaluate((el) => el === document.activeElement), "o foco começa no primeiro campo");
  check(await a.evaluate(() => getComputedStyle(document.documentElement).overflow === "hidden"), "a página atrás não rola");
  await a.mouse.click(5, 5);
  check((await dialog().count()) === 1, "tocar fora não fecha");
  await dialog().getByRole("button", { name: "Fechar", exact: true }).click();
  await gone();
  check(await opener.evaluate((el) => el === document.activeElement), "o foco volta ao botão");
  await opener.click();
  await dialog().getByLabel("Nome", { exact: true }).fill("Banco");
  await dialog().getByLabel("Saldo de hoje", { exact: false }).fill("1.000,00");
  await dialog().getByRole("button", { name: "Adicionar conta", exact: true }).click();
  await gone();
  await a.getByText("Conta adicionada.").waitFor();
  await a.getByRole("group", { name: "Lançar" }).waitFor();
  step("conta no modal: foco no campo, fecha ao salvar e confirma");

  // ---------- dois lançamentos seguidos, sem recarregar ----------
  const spend = async (open, amount, title) => {
    await open();
    await dialog().getByRole("heading", { name: title }).waitFor();
    await dialog().getByLabel("Valor (R$)").fill(amount);
    await dialog().getByLabel("Categoria").selectOption({ index: 1 });
    await dialog().getByRole("button", { name: "Registrar", exact: true }).click();
    await gone();
    await a.getByText("Lançamento registrado.").waitFor();
  };
  const shortcut = (name) => () => a.getByRole("group", { name: "Lançar" }).getByRole("button", { name }).click();
  await spend(shortcut("Novo gasto"), "10,00", "Novo gasto");
  await spend(shortcut("Novo gasto"), "10,00", "Novo gasto");
  await spend(newExpense, "5,00", "Novo gasto");
  await until(async () => (await entries()).length === 3, "três lançamentos");
  const hero = section(a, "Dinheiro realmente livre").locator("p").first();
  await until(async () => (await hero.innerText()) === "R$ 975,00", "a página atualiza sozinha: " + (await hero.innerText()));
  step("lançamentos seguidos, inclusive iguais, entram todos e a tela se atualiza");

  await shortcut("Nova receita")();
  await dialog().getByRole("heading", { name: "Nova receita" }).waitFor();
  check(await dialog().getByRole("radio", { name: "Receita" }).isChecked(), "já vem em Receita");
  await dialog().getByLabel("Valor (R$)").fill("abc");
  await dialog().getByLabel("Categoria").selectOption("Salário");
  await dialog().getByRole("button", { name: "Registrar", exact: true }).click();
  await dialog().getByText("Escreva o valor assim").waitFor();
  check((await dialog().getByLabel("Valor (R$)").inputValue()) === "abc", "com erro, o modal fica com o digitado");
  await dialog().getByLabel("Valor (R$)").fill("25,00");
  await dialog().getByRole("button", { name: "Registrar", exact: true }).click();
  await gone();
  await until(async () => (await entries()).some((e) => e.kind === "income" && e.cents === 2500), "receita");
  step("receita no modal: erro mantém aberto, acerto fecha");

  await a.goto(`${APP}/hoje`);
  const today = section(a, "Dinheiro realmente livre").locator("p").first();
  await until(async () => (await today.innerText()) === "R$ 1.000,00", "Hoje: " + (await today.innerText().catch(() => "")));
  await spend(newExpense, "100,00", "Novo gasto");
  await until(async () => (await today.innerText()) === "R$ 900,00", "Hoje atualiza depois do modal");
  check(a.url() === `${APP}/hoje`, "continua em Hoje");
  step("lançar de Hoje atualiza o dinheiro sem sair da tela");

  // Sem animação, as capturas saem nítidas.
  await a.emulateMedia({ reducedMotion: "reduce" });
  await a.goto(`${APP}/lancar`);
  await a.waitForURL(`${APP}/dinheiro`);
  await dialog().getByRole("heading", { name: "Novo gasto" }).waitFor();
  await until(async () => dialog().getByLabel("Valor (R$)").evaluate((el) => el === document.activeElement), "o cursor começa no valor");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/modal-gasto.png` });
  await a.keyboard.press("Escape");
  await gone();
  step("o link antigo de lançar abre o Dinheiro com o modal");

  // ---------- tarefa e sem internet ----------
  await a.goto(`${APP}/hoje`);
  await a.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await dialog().getByLabel("O que precisa fazer").fill("Pagar o condomínio");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/modal-tarefa.png` });
  await dialog().getByRole("button", { name: "Adicionar", exact: true }).click();
  await gone();
  await a.getByText("Tarefa criada: Pagar o condomínio").waitFor();
  await a.context().setOffline(true);
  await newExpense();
  await dialog().getByText("Registrar no Dinheiro precisa de internet.", { exact: false }).waitFor();
  await a.keyboard.press("Escape");
  await a.getByRole("button", { name: "Novo hábito ou meta", exact: true }).click();
  await dialog().getByLabel("Nome do hábito").fill("Alongar sem rede");
  await dialog().getByRole("button", { name: "Adicionar", exact: true }).click();
  await gone();
  await a.context().setOffline(false);
  await until(async () => (await rows("select 1 from items where owner_id=$1 and title='Alongar sem rede'", [A.id])).length === 1, "enviado");
  step("de Hoje: tarefa e hábito no modal, também sem internet; o dinheiro avisa que precisa de rede");

  if (SHOTS) {
    await a.goto(`${APP}/listas`);
    await a.getByRole("button", { name: "Adicionar item", exact: true }).click();
    await dialog().getByLabel("Novo item").fill("Leite");
    await a.screenshot({ path: `${SHOTS}/modal-item.png` });
    await a.keyboard.press("Escape");
    await a.setViewportSize({ width: 1280, height: 860 });
    await a.goto(`${APP}/dinheiro`);
    await a.screenshot({ path: `${SHOTS}/modal-dinheiro-desktop.png`, fullPage: true });
    await a.getByRole("button", { name: "Adicionar conta a pagar", exact: true }).click();
    await a.screenshot({ path: `${SHOTS}/modal-conta-desktop.png` });
    await a.keyboard.press("Escape");
    await a.evaluate(() => localStorage.setItem("aurevo:theme", "dark"));
    await a.setViewportSize({ width: 390, height: 844 });
    await a.reload();
    await a.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await a.getByRole("group", { name: "Lançar" }).getByRole("button", { name: "Novo gasto" }).click();
    await dialog().getByLabel("Valor (R$)").waitFor();
    await a.screenshot({ path: `${SHOTS}/modal-escuro.png` });
    await a.keyboard.press("Escape");
  }
});
