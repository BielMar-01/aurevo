// Bloco E: importar extrato (OFX e CSV), com duplicados, categorias e limites.
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { check, run, SHOTS, step, until } from "./harness.mjs";

const DIR = new URL("../arquivos-extrato/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
mkdirSync(DIR, { recursive: true });
const file = (name, content, encoding = "utf8") => {
  const path = DIR + name;
  writeFileSync(path, encoding === "latin1" ? Buffer.from(content, "latin1") : content, encoding === "latin1" ? undefined : "utf8");
  return path;
};
const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const compact = (offset) => day(offset).replaceAll("-", "");
const br = (offset) => day(offset).split("-").reverse().join("/");

const OFX = `OFXHEADER:100
DATA:OFXSGML
VERSION:102

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${compact(-5)}120000[-3:BRT]<TRNAMT>-45.90<FITID>A001<MEMO>MERCADO BOM PRECO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${compact(-4)}<TRNAMT>-18.50<FITID>A002<MEMO>UBER *TRIP</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>${compact(-3)}<TRNAMT>3500.00<FITID>A003<NAME>SALARIO<MEMO>SALARIO EMPRESA X</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${compact(-2)}<TRNAMT>-120.00<FITID>A004<MEMO>FARMACIA &amp; CIA</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${compact(9)}<TRNAMT>-10.00<FITID>A005<MEMO>FUTURO</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

await run(3160, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Importar A");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");
  const shot = async (name, full = true) => SHOTS && (await a.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }));
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  const bank = randomUUID();
  const card = randomUUID();

  // ---------- sem conta ----------
  await a.goto(`${APP}/dinheiro/importar`);
  await main.getByText("Cadastre uma conta em", { exact: false }).waitFor();
  step("sem conta cadastrada, a tela explica o que fazer");

  await rows("insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$3,'Banco','checking',500000), ($2,$3,'Cartão','credit_card',0)", [bank, card, A.id]);
  const spend = (offset, cents, category, description, account = bank) => rows(
    "insert into transactions (space_id, owner_id, kind, amount_cents, occurred_on, category, description, account_id) values ($1,$2,'expense',$3,$4,$5,$6,$7)",
    [personal, A.id, -cents, day(offset), category, description, account]);
  // O que já está lançado: um igual ao do arquivo, e um histórico que ensina a categoria do Uber.
  await spend(-5, 4590, "Mercado", "Mercado");
  await spend(-30, 2000, "Transporte", "Uber");
  await spend(-31, 2500, "Transporte", "Uber");
  const imported = (account = bank) => rows("select * from transactions where account_id=$1 and client_op_id is not null order by occurred_on, amount_cents", [account]);

  // ---------- OFX ----------
  await a.goto(`${APP}/dinheiro/importar`);
  await a.locator('input[type="file"]').waitFor();
  const upload = (path) => a.locator('input[type="file"]').setInputFiles(path);
  // A tela abre com a primeira conta da lista, que pode ser o cartão.
  await main.getByLabel("Importar para a conta").selectOption({ label: "Banco" });
  await upload(file("extrato.ofx", OFX));
  const list = main.getByRole("list").filter({ has: a.getByRole("checkbox") });
  await main.getByText("5 no arquivo").waitFor();
  const box = (text) => main.getByRole("checkbox", { name: new RegExp(`^Importar: ${text}`) });
  check(await box("UBER \\*TRIP").isChecked(), "novo vem marcado");
  check(await box("SALARIO EMPRESA X").isChecked(), "entrada vem marcada");
  check(await box("FARMACIA & CIA").isChecked(), "novo vem marcado");
  check(!(await box("MERCADO BOM PRECO").isChecked()), "o que parece já lançado vem desmarcado");
  await main.getByText("parece já lançado").waitFor();
  check(await box("FUTURO").isDisabled(), "data no futuro não dá para marcar");
  await main.getByText("data no futuro").waitFor();
  check((await main.getByLabel(/^Categoria: UBER/).inputValue()) === "Transporte", "categoria sugerida pelo histórico");
  check((await main.getByLabel(/^Categoria: SALARIO EMPRESA X/).inputValue()) === "Outros", "sem histórico, Outros");
  await main.getByText("3 selecionados").waitFor();
  await main.getByText("Saídas R$ 138,50 · Entradas R$ 3.500,00").waitFor();
  await shot("importar-ofx");
  await main.getByLabel(/^Categoria: SALARIO EMPRESA X/).selectOption("Salário");
  await main.getByLabel(/^Categoria: FARMACIA/).selectOption("Saúde");
  await main.getByRole("button", { name: "Importar 3" }).click();
  await main.getByRole("heading", { name: "Importação concluída" }).waitFor();
  await main.getByText("3 lançamentos importados.").waitFor();
  const got = await imported();
  check(got.length === 3, "três no banco: " + got.length);
  const by = (text) => got.find((t) => t.description.includes(text));
  check(Number(by("UBER").amount_cents) === -1850 && by("UBER").category === "Transporte" && by("UBER").kind === "expense", "uber");
  check(Number(by("SALARIO").amount_cents) === 350000 && by("SALARIO").category === "Salário" && by("SALARIO").kind === "income", "salário");
  check(by("FARMACIA").description === "FARMACIA & CIA" && by("FARMACIA").category === "Saúde", "entidade do OFX decodificada");
  check((await rows("select count(*)::int n from transactions where account_id=$1", [bank]))[0].n === 6, "a conta tem os 3 antigos e os 3 novos");
  await main.getByRole("link", { name: "Ver os lançamentos" }).waitFor();
  step("o OFX é lido, marca o que é novo, sugere categoria, deixa de fora o que parece já lançado e o futuro");

  // ---------- importar o mesmo arquivo de novo ----------
  await upload(file("extrato.ofx", OFX));
  await main.getByText("5 no arquivo").waitFor();
  await until(async () => (await main.getByText("já importado antes").count()) === 3, "três já importados");
  check(await box("UBER").isDisabled(), "já importado não dá para marcar");
  check((await main.getByRole("button", { name: /^Importar \d/ }).isDisabled()), "nada para importar");
  await main.getByText("0 selecionados").waitFor();
  check((await rows("select count(*)::int n from transactions where account_id=$1", [bank]))[0].n === 6, "nada mudou");
  step("importar o mesmo extrato de novo não duplica nada");

  // ---------- CSV em Windows-1252, com texto antes dos títulos ----------
  const CSV = `Extrato da conta corrente\r\nAgência 1234;Conta 56789\r\n\r\nData;Histórico;Valor\r\n${br(-12)};Padaria São José;-12,40\r\n${br(-11)};PIX recebido João;1.250,00\r\n${br(-11)};Café;-5,00\r\n${br(-11)};Café;-5,00\r\n${br(-10)};Linha sem valor;\r\n`;
  await upload(file("extrato.csv", CSV, "latin1"));
  await main.getByRole("heading", { name: "Colunas do arquivo" }).waitFor();
  await main.getByText("4 no arquivo").waitFor();
  await main.getByText("Padaria São José", { exact: true }).waitFor();
  await main.getByText("1 linha foi ignorada", { exact: false }).waitFor();
  check((await main.getByLabel("Data", { exact: true }).inputValue()) === "0" && (await main.getByLabel("Valor", { exact: true }).inputValue()) === "2", "colunas reconhecidas");
  check((await main.getByRole("checkbox", { name: /^Importar: Café/ }).count()) === 2, "dois cafés iguais continuam sendo dois");
  await shot("importar-csv");
  await main.getByRole("button", { name: "Importar 4" }).click();
  await main.getByText("4 lançamentos importados.").waitFor();
  check((await imported()).length === 7, "o CSV entrou: " + (await imported()).length);
  check((await imported()).some((t) => t.description === "Padaria São José"), "os acentos do Windows-1252 saíram certos");
  step("o CSV em Windows-1252 é lido com os acentos certos, pulando o que vem antes dos títulos");

  // ---------- mapeamento à mão e cartão com sinais invertidos ----------
  const CARD_CSV = `data,descrição,valor,obs\n${day(-8)},Livraria,59.90,x\n${day(-7)},Streaming,39.90,x\n${day(-6)},Pagamento recebido,-500.00,x\n`;
  await main.getByLabel("Importar para a conta").selectOption({ label: "Cartão (cartão)" });
  await upload(file("cartao.csv", CARD_CSV));
  await main.getByText("3 no arquivo").waitFor();
  check(await main.getByLabel("Inverter os sinais", { exact: false }).isChecked(), "no cartão, compras positivas sugerem inverter");
  await main.getByText("-R$ 59,90", { exact: false }).first().waitFor();
  check(!(await box("Pagamento recebido").isChecked()), "o pagamento do cartão não vem marcado");
  await main.getByText("pagamento ou estorno: confira").waitFor();
  await main.getByLabel("Descrição", { exact: true }).selectOption({ label: "Nenhuma" });
  await main.getByText("Sem descrição", { exact: false }).first().waitFor();
  await main.getByLabel("Descrição", { exact: true }).selectOption({ label: "descrição" });
  await main.getByText("Livraria", { exact: true }).waitFor();
  await main.getByLabel("Inverter os sinais", { exact: false }).uncheck();
  await main.getByText("R$ 59,90", { exact: true }).first().waitFor();
  await main.getByLabel("Inverter os sinais", { exact: false }).check();
  await main.getByRole("button", { name: "Importar 2" }).click();
  await main.getByText("2 lançamentos importados.").waitFor();
  const onCard = await imported(card);
  check(onCard.length === 2 && onCard.every((t) => Number(t.amount_cents) < 0 && t.kind === "expense"), "compras do cartão viram gastos");
  check((await rows("select balance_cents::int b from account_balances where id=$1", [card]))[0].b === -9980, "a fatura soma as compras");
  step("no cartão, as compras positivas são invertidas, o pagamento não vem marcado e as colunas se ajustam à mão");

  // ---------- limites e arquivos ruins ----------
  await upload(file("lixo.csv", "isto não\né um extrato\nde jeito nenhum\n"));
  await main.getByText("Não achei lançamentos neste arquivo.").waitFor();
  const many = ["Data;Descrição;Valor", ...Array.from({ length: 2001 }, (_, i) => `${br(-20)};Compra ${i};-1,00`)].join("\n");
  await upload(file("grande.csv", many));
  await main.getByText("O arquivo tem 2001 lançamentos e o limite é 2000.", { exact: false }).waitFor();
  await upload(file("enorme.csv", "Data;Descrição;Valor\n" + "x".repeat(2_100_000)));
  await main.getByText("O arquivo passa de 2 MB.", { exact: false }).waitFor();
  const exactly = ["Data;Descrição;Valor", ...Array.from({ length: 250 }, (_, i) => `${br(-20)};Compra ${i};-${i + 1},00`)].join("\n");
  await main.getByLabel("Importar para a conta").selectOption({ label: "Banco" });
  await upload(file("duzentos.csv", exactly));
  await main.getByText("250 no arquivo").waitFor();
  await main.getByRole("button", { name: "Importar 250" }).click();
  await main.getByText("250 lançamentos importados.").waitFor({ timeout: 60_000 });
  check((await imported()).length === 7 + 250, "dois lotes de 200 e 50: " + (await imported()).length);
  step("arquivo ruim, grande demais e acima do limite avisam; 250 linhas entram em dois lotes");

  // ---------- celular pequeno ----------
  await upload(file("extrato.ofx", OFX.replaceAll("A00", "B00")));
  await main.getByText("5 no arquivo").waitFor();
  await a.setViewportSize({ width: 360, height: 780 });
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "cabe em 360 px");
  await shot("importar-360", false);
  await a.setViewportSize({ width: 390, height: 844 });
  await a.goto(`${APP}/dinheiro/lancamentos`);
  await main.getByRole("link", { name: "Importar extrato do banco" }).click();
  await a.waitForURL(`${APP}/dinheiro/importar`);
  step("o atalho em Lançamentos leva à importação, e tudo cabe no celular pequeno");
});
