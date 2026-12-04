// Orçamento por categoria no Hoje: o que ainda cabe e o que passou.
import { randomUUID } from "node:crypto";
import { check, run, step } from "./harness.mjs";

await run(3174, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Orçamento");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  const account = randomUUID();
  await rows("insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$2,'Banco','checking',900000)", [account, A.id]);
  // O dia 1º do mês é o que sempre cai no mês de hoje, em qualquer data de execução.
  const first = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 8) + "01";
  const spend = (cents, category) => rows(
    "insert into transactions (space_id, owner_id, kind, amount_cents, occurred_on, category, description, account_id) values ($1,$2,'expense',$3,$4,$5,'Compra',$6)",
    [personal, A.id, -cents, first, category, account]);
  await spend(60000, "Mercado");
  await spend(12500, "Transporte");

  await a.goto(`${APP}/hoje`);
  check((await a.getByRole("region", { name: "Orçamento do mês" }).count()) === 0, "sem orçamento definido, o cartão não aparece");

  await rows("insert into budgets (owner_id, category, monthly_cents) values ($1,'Mercado',80000), ($1,'Transporte',10000), ($1,'Lazer',20000), ($1,'Casa',30000)", [A.id]);
  await a.reload();
  const card = a.getByRole("region", { name: "Orçamento do mês" });
  await card.waitFor();
  await card.getByText("Passou R$ 25,00 do previsto de R$ 100,00").waitFor();
  await card.getByText("Faltam R$ 200,00 de R$ 800,00").waitFor();
  const items = await card.getByRole("listitem").allInnerTexts();
  check(items.length === 3 && items[0].startsWith("Transporte") && items[1].startsWith("Mercado"), "as 3 mais apertadas, a que passou primeiro: " + JSON.stringify(items));
  await card.getByRole("link", { name: "Ver as 4 categorias" }).click();
  await a.waitForURL(/\/dinheiro\/planejamento/);
  step("o Hoje mostra o que falta em cada categoria, a mais apertada primeiro");
});
