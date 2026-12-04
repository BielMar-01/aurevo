// Bloco B: Configurações, a tela Hoje curta e ajustável, e as linhas compactas.
import { check, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, openTask, taskModal } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);

await run(3149, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Ajustes A");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  await rows("insert into accounts (owner_id, name, kind, opening_balance_cents) values ($1,'Banco','checking',500000)", [A.id]);
  for (let i = 1; i <= 5; i++) {
    await rows("insert into items (space_id, owner_id, kind, visibility, title, due_at, data) values ($1,$2,'bill','private',$3,$4,$5)",
      [personal, A.id, `Conta ${i}`, `${day(i)}T12:00:00-03:00`, JSON.stringify({ amount_cents: 1000 * i, category: "Moradia" })]);
  }

  // ---------- Configurações ----------
  await a.goto(`${APP}/hoje`);
  await a.getByRole("link", { name: "Configurações", exact: true }).first().click();
  await a.waitForURL(`${APP}/configuracoes`);
  for (const [name, path, text] of [
    ["Tela Hoje", "/configuracoes/hoje", "Marque o que quer ver em Hoje"],
    ["Aparência", "/configuracoes/aparencia", "Vale para este aparelho"],
    ["Itens novos", "/configuracoes/novos-itens", "Tudo o que você cria é só seu"],
    ["Dinheiro", "/configuracoes/dinheiro", "A margem usada é o maior valor"],
    ["Conta e dados", "/configuracoes/conta", "Baixe uma cópia do que é seu"],
  ]) {
    await main.getByRole("link", { name: new RegExp(`^${name}`) }).click();
    await a.waitForURL(`${APP}${path}`);
    await main.getByText(text, { exact: false }).first().waitFor();
    await main.getByRole("link", { name: "Voltar para Configurações" }).click();
    await a.waitForURL(`${APP}/configuracoes`);
  }
  await main.getByRole("link", { name: /^Avisos/ }).waitFor();
  await main.getByRole("button", { name: "Sair da conta" }).waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/configuracoes.png`, fullPage: true });
  step("Configurações reúne os ajustes, cada um numa página curta, com volta");

  // ---------- Hoje: o que há para fazer vem primeiro ----------
  await a.goto(`${APP}/hoje`);
  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Pagar o boleto");
  await a.getByRole("dialog").getByRole("button", { name: "Adicionar", exact: true }).click();
  const bills = section(a, "Contas a vencer");
  await bills.getByText("Conta 1", { exact: true }).waitFor();
  const top = async (title) => (await a.getByRole("heading", { name: title, exact: true }).boundingBox()).y;
  check((await top("Tarefas de hoje")) < (await top("Contas a vencer")), "tarefas vêm antes do dinheiro");
  check((await bills.getByRole("listitem").count()) === 3, "no máximo três contas");
  await bills.getByRole("link", { name: "Ver tudo em Dinheiro (mais 2)" }).waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/hoje-curto.png`, fullPage: true });
  step("Hoje mostra primeiro as tarefas, e só três contas, com o atalho para o resto");

  await a.getByRole("link", { name: "Escolher o que aparece em Hoje" }).click();
  await a.waitForURL(`${APP}/configuracoes/hoje`);
  const box = (name) => main.getByLabel(name, { exact: true });
  for (const name of ["Tarefas de hoje", "Hábitos de hoje", "Dinheiro livre", "Contas a vencer", "Listas", "Resumo da semana"]) {
    check(await box(name).isChecked(), "marcado por padrão: " + name);
  }
  for (const name of ["Dinheiro livre", "Contas a vencer", "Listas"]) await box(name).uncheck();
  await main.getByRole("button", { name: "Salvar escolhas" }).click();
  await main.getByText("Escolhas salvas.").waitFor();
  const [saved] = await rows("select hidden_today from profiles where id=$1", [A.id]);
  check(saved.hidden_today.join() === "money,bills,lists", "gravado: " + saved.hidden_today);

  const moneyRequests = [];
  a.on("request", (r) => r.url().includes("/api/money") && moneyRequests.push(r.url()));
  await a.goto(`${APP}/hoje`);
  await a.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();
  await until(async () => (await a.getByRole("heading", { name: "Contas a vencer" }).count()) === 0 && (await a.getByText("Dinheiro realmente livre").count()) === 0 && (await a.getByRole("link", { name: /^Listas/ }).count()) === 0, "blocos escondidos");
  await a.waitForTimeout(1500);
  check(moneyRequests.length === 0, "escondido, o dinheiro nem é buscado");
  await a.getByRole("link", { name: /Resumo da semana/ }).waitFor();
  step("o que se esconde some de Hoje, e o dinheiro escondido nem é buscado");

  const other = await signedIn(A);
  await other.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();
  await until(async () => (await other.getByRole("heading", { name: "Contas a vencer" }).count()) === 0, "vale no outro aparelho");
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/hoje"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await a.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();
  check((await a.getByRole("heading", { name: "Contas a vencer" }).count()) === 0 && (await a.getByRole("link", { name: /^Listas/ }).count()) === 0, "sem rede, a escolha continua");
  await a.context().setOffline(false);
  step("a escolha vale em outros aparelhos e também sem internet");

  await a.goto(`${APP}/configuracoes/hoje`);
  for (const name of ["Dinheiro livre", "Contas a vencer", "Listas"]) await box(name).check();
  await box("Tarefas de hoje").uncheck();
  await main.getByRole("button", { name: "Salvar escolhas" }).click();
  await main.getByText("Escolhas salvas.").waitFor();
  await a.goto(`${APP}/hoje`);
  await a.getByRole("heading", { name: "Contas a vencer" }).waitFor();
  await until(async () => (await a.getByRole("heading", { name: "Tarefas de hoje" }).count()) === 0, "tarefas escondidas");
  await a.getByText("Tudo em dia por hoje.", { exact: false }).waitFor();
  step("dá para voltar a mostrar; escondendo as tarefas, a saudação não as conta");

  // ---------- tarefas compactas ----------
  await a.goto(`${APP}/tarefas`);
  const row = a.getByRole("listitem").filter({ has: a.getByText("Pagar o boleto", { exact: true }) });
  await row.waitFor();
  check((await main.getByRole("button", { name: /^(Editar|Excluir|Adiar): / }).count()) === 0, "sem botões de ação na linha");
  check((await row.getByText("Só você").count()) === 0, "o comum não ganha etiqueta");
  const height = (await row.boundingBox()).height;
  check(height <= 64, `linha baixa: ${height}`);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/tarefas-compactas.png`, fullPage: true });
  const details = await openTask(a, "Pagar o boleto");
  await details.getByText("Só você").waitFor();
  await details.getByRole("button", { name: "Editar: Pagar o boleto" }).waitFor();
  await details.getByRole("button", { name: "Excluir: Pagar o boleto" }).waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/tarefa-detalhes.png` });
  await closeModal(a);
  step("a tarefa ocupa pouco espaço; tocando, aparecem quem vê, editar e excluir");

  // ---------- o que saiu das outras telas ----------
  await a.goto(`${APP}/dinheiro/planejamento`);
  await a.getByRole("heading", { name: "Metas" }).waitFor();
  check((await a.getByRole("heading", { name: /^(Categorias|Alertas|Cálculo do dinheiro livre)$/ }).count()) === 0, "Planejamento sem ajustes");
  await a.getByRole("link", { name: "Cálculo do dinheiro livre, alertas e categorias" }).click();
  await a.waitForURL(`${APP}/configuracoes/dinheiro`);
  for (const name of ["Cálculo do dinheiro livre", "Alertas", "Categorias"]) await a.getByRole("heading", { name, exact: true }).waitFor();
  await a.goto(`${APP}/espacos`);
  await main.getByRole("link", { name: /^Configurações/ }).waitFor();
  for (const gone of ["Sair da conta", "Salvar escolha"]) check((await main.getByRole("button", { name: gone }).count()) === 0, "fora de Espaços: " + gone);
  check((await main.getByText("Excluir minha conta").count()) === 0 && (await main.getByRole("heading", { name: "Seus dados" }).count()) === 0, "dados e exclusão saíram");
  await a.goto(`${APP}/perfil`);
  check((await a.getByRole("group", { name: "Tema" }).count()) === 0, "tema saiu do Perfil");
  step("Planejamento, Espaços e Perfil ficam só com o assunto deles");

  // ---------- no computador ----------
  await a.setViewportSize({ width: 1280, height: 860 });
  await a.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Ajustes" }).click();
  await a.waitForURL(`${APP}/configuracoes`);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/configuracoes-desktop.png` });
  step("no computador, Ajustes fica no menu lateral");
});
