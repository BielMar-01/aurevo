import { check, reveal, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, settle, openRow, dialogsLeft } from "./modals.mjs";

const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

await run(3136, async ({ APP, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Casa A");
  const B = await createUser("Teste Casa B");
  const C = await createUser("Teste Casa C");
  const use = (page) => (state.current = page);
  const row = (scope, page, text) => scope.getByRole("listitem").filter({ has: page.getByText(text, { exact: true }) }).first();
  const one = async (sql, params) => (await rows(sql, params))[0];
  const count = async (sql, params) => (await one(`select count(*)::int n from (${sql}) q`, params)).n;

  const a = await signedIn(A);
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço da Família" }).click();
  const family = () => section(a, "Família");
  const join = async (user, role, button) => {
    use(a);
    await family().getByRole("button", { name: button }).click();
    const code = (await family().locator(`p[data-invite="${role}"]`).innerText()).trim();
    const page = await device();
    await page.goto(`${APP}/convite/${code}`);
    await page.waitForURL(`${APP}/entrar`);
    await submitLogin(page, user);
    await page.waitForURL(`${APP}/convite/${code}`);
    await page.getByRole("button", { name: "Entrar na Família" }).click();
    await page.waitForURL(`${APP}/espacos`);
    return page;
  };
  const b = await join(B, "guardian", "Convidar responsável");
  const c = await join(C, "member", "Convidar membro");

  // ---------- papéis e posse ----------
  use(a);
  await a.goto(`${APP}/espacos`);
  const role = async (user) =>
    (await one("select m.role from space_members m join spaces s on s.id=m.space_id where s.kind='family' and m.user_id=$1 and m.left_at is null", [user.id])).role;
  await openRow(family(), a, "Teste Casa C");
  await a.getByRole("button", { name: "Tornar Teste Casa C Responsável" }).click();
  await until(async () => (await role(C)) === "guardian", "virou responsável");
  await a.getByRole("button", { name: "Tornar Teste Casa C Membro" }).click();
  await until(async () => (await role(C)) === "member", "voltou a membro");
  await closeModal(a);
  await openRow(family(), a, "Teste Casa B");
  await a.getByRole("button", { name: "Passar a posse para Teste Casa B" }).click();
  await until(async () => (await role(B)) === "owner" && (await role(A)) === "guardian", "posse passou");
  await until(async () => (await family().getByRole("button", { name: /Passar a posse/ }).count()) === 0, "A perde os controles");
  use(b);
  await b.goto(`${APP}/espacos`);
  await openRow(section(b, "Família"), b, "Teste Casa A");
  await b.getByRole("button", { name: "Passar a posse para Teste Casa A" }).click();
  await until(async () => (await role(A)) === "owner" && (await role(B)) === "guardian", "posse voltou");
  step("o Dono troca o papel e passa a posse");

  // ---------- dinheiro da família ----------
  const addAccount = async (page, name, kind, value) => {
    await page.goto(`${APP}/dinheiro`);
    const box = await reveal(page, page, "Adicionar conta ou cartão");
    await box.getByLabel("Nome").fill(name);
    await box.getByLabel("Tipo").selectOption(kind);
    await box.getByLabel("Saldo de hoje").fill(value);
    await box.getByRole("button", { name: "Adicionar conta" }).click();
    await row(section(page, "Contas e cartões"), page, name).waitFor();
  };
  use(a);
  await addAccount(a, "Banco A", "checking", "3.000,00");
  use(c);
  await addAccount(c, "Banco C", "checking", "3.000,00");
  await addAccount(c, "Poupança C", "savings", "0");
  use(a);
  await a.goto(`${APP}/dinheiro`);
  const bills = (page) => section(page, "Contas a pagar");
  const add = await reveal(bills(a), a, "Adicionar conta a pagar");
  await add.getByLabel("O que é").fill("Energia");
  await add.getByLabel("Valor (R$)").fill("150");
  await add.getByLabel("Vencimento").fill(today);
  await add.getByLabel("Repetição").selectOption({ label: "Todo mês" });
  await add.getByRole("button", { name: "Adicionar conta a pagar" }).click();
  const edit = await openRow(bills(a), a, "Energia");
  check((await edit.getByRole("button", { name: "Compartilhar com o casal" }).count()) === 0, "sem casal não oferece");
  await edit.getByRole("button", { name: "Compartilhar com a família" }).click();
  await row(bills(a), a, "Energia").getByText("Da família · quem paga: você").waitFor();
  await closeModal(a);
  check(a.questions.at(-1).includes("cada adulto da Família") && !a.questions.at(-1).includes("acerto"), "pergunta da família");
  const editAgain = await openRow(bills(a), a, "Energia");
  await editAgain.getByLabel("Quem paga Energia").selectOption({ label: "Teste Casa C" });
  await editAgain.getByRole("button", { name: "Salvar quem paga" }).click();
  await until(async () => (await count("select 1 from items where title='Energia' and data->>'payer'=$1", [C.id])) === 1, "C paga");
  use(c);
  await c.goto(`${APP}/dinheiro`);
  await row(bills(c), c, "Energia").getByText("Da família · quem paga: você").waitFor();
  await settle(row(bills(c), c, "Energia"), c, "Pagar: Energia");
  await until(async () => (await count("select 1 from transactions where owner_id=$1 and bill_id is not null and couple_space_id is null", [C.id])) === 1, "pago por C, sem acerto");
  await until(async () => (await count("select 1 from items where title='Energia' and done_at is null and data->>'payer'=$1", [C.id])) === 1, "próxima segue com C");
  use(a);
  await a.goto(`${APP}/dinheiro`);
  const others = await reveal(bills(a), a, "Da casa, pagas por Teste Casa C (1)");
  check((await others.getByText("entra no acerto").count()) === 0, "família não tem acerto");
  step("conta da família: quem paga é escolhido, sem acerto");

  await a.goto(`${APP}/dinheiro/planejamento`);
  const goalBox = await reveal(a, a, "Criar meta");
  await goalBox.getByLabel("Nome da meta").fill("Férias");
  await goalBox.getByLabel("Quanto quer juntar").fill("2.000,00");
  await goalBox.getByLabel("Aporte por mês").fill("200");
  await goalBox.getByRole("button", { name: "Criar meta" }).click();
  const goalEdit = await openRow(section(a, "Metas"), a, "Férias");
  await goalEdit.getByRole("button", { name: "Compartilhar com a família" }).click();
  await section(a, "Metas").getByText(/Meta da família/).waitFor();
  await closeModal(a);
  use(c);
  await c.goto(`${APP}/dinheiro/planejamento`);
  const save = await reveal(section(c, "Metas"), c, "Guardar em Férias");
  await save.getByLabel("Valor (R$)").fill("90");
  await save.getByRole("button", { name: "Guardar" }).click();
  await section(c, "Metas").getByText(/Meta da família · você guardou R\$ 90,00 · plano de todos: R\$ 200,00/).waitFor();
  use(a);
  await a.reload();
  await section(a, "Metas").getByText(/R\$ 90,00 de R\$ 2\.000,00/).waitFor();
  step("meta da família soma o que cada adulto guardou");

  // ---------- missões: teto, edição ----------
  const kidsPage = `${APP}/espacos/familia/kids`;
  await a.goto(kidsPage);
  const profiles = await reveal(section(a, "Perfis de criança"), a, "Adicionar criança");
  await profiles.getByLabel("Nome ou apelido").fill("Lia");
  await profiles.getByLabel(/Sou responsável legal/).check();
  await profiles.getByRole("button", { name: "Criar perfil" }).click();
  const lia = () => section(a, "Lia");
  await lia().getByText("0 pontos", { exact: true }).waitFor();
  const addMission = async (title, points) => {
    const box = await reveal(lia(), a, "Nova missão para Lia");
    await box.getByLabel("Missão", { exact: true }).fill(title);
    await box.getByLabel("Pontos").fill(points);
    await box.getByRole("button", { name: "Criar missão" }).click();
    await lia().getByText(title, { exact: true }).first().waitFor();
  };
  await addMission("Guardar brinquedos", "10");
  await addMission("Regar a horta", "6");
  const cap = await reveal(section(a, "Teto de pontos por dia"), a, "Mudar o teto");
  await cap.getByLabel("Pontos por dia").fill("12");
  await cap.getByRole("button", { name: "Salvar teto" }).click();
  await lia().getByText("Hoje: 0 de 12 pontos do teto diário.").waitFor();
  const change = await reveal(await openRow(lia(), a, "Regar a horta"), a, "Editar missão Regar a horta");
  await change.getByLabel("Missão", { exact: true }).fill("Regar a horta toda");
  await change.getByLabel("Pontos").fill("8");
  await change.getByLabel("Quando").selectOption("weekly");
  await change.getByRole("button", { name: "Salvar missão" }).click();
  await dialogsLeft(a, 1);
  await closeModal(a);
  await lia().getByText("Extra, 8 pontos · Toda semana · A fazer").waitFor();
  step("muda o teto do dia e edita uma missão");

  // ---------- aparelho da criança ----------
  const device1 = await lia().locator("summary").getByText("Aparelho próprio de Lia", { exact: true }).click().then(() => lia());
  const newCode = async () => {
    await device1.getByRole("button", { name: /^Gerar (código para o aparelho de Lia|outro código)$/ }).click();
    await device1.getByRole("img", { name: "QR code para conectar o aparelho" }).waitFor();
    return (await device1.locator("p[data-pairing]").innerText()).trim();
  };
  const code = await newCode();
  check(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code), "formato do código: " + code.length);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/kids-pareamento.png`, fullPage: true });

  await a.goto(`${APP}/kids/parear`);
  await a.getByText("Há uma conta aberta neste aparelho.", { exact: false }).waitFor();
  check((await a.getByLabel("Código").count()) === 0, "com conta aberta não pareia");

  const tablet = await device();
  await tablet.goto(`${APP}/entrar`);
  await tablet.getByRole("link", { name: /aparelho de uma criança/ }).click();
  await tablet.waitForURL(`${APP}/kids/parear`);
  await tablet.getByLabel("Código").fill("AAAA-AAAA");
  await tablet.getByRole("button", { name: "Conectar este aparelho" }).click();
  await tablet.getByText("Este código não vale.", { exact: false }).waitFor();
  // Como no QR code: o código vem depois do "#".
  await tablet.goto("about:blank");
  await tablet.goto(`${APP}/kids/parear#${code.replace("-", "")}`);
  await until(async () => (await tablet.getByLabel("Código").inputValue()) === code.replace("-", ""), "código preenchido");
  await tablet.getByRole("button", { name: "Conectar este aparelho" }).click();
  await tablet.waitForURL(`${APP}/kids`);
  await tablet.getByRole("heading", { name: "Lia", exact: true }).waitFor();
  const cookies = await tablet.context().cookies();
  const secret = cookies.find((k) => k.name === "aurevo_kids_device");
  check(secret?.httpOnly && !cookies.some((k) => k.name.startsWith("sb-")), "só o segredo httpOnly, sem sessão");
  check((await count("select 1 from kids_devices where token_hash=$1", [secret.value])) === 0, "o segredo não é guardado como veio");
  for (const path of ["/", "/hoje", "/dinheiro", "/espacos", "/entrar", "/cadastrar", "/kids/parear"]) {
    await tablet.goto(`${APP}${path}`);
    check(new URL(tablet.url()).pathname === "/kids", `${path} abriu ${new URL(tablet.url()).pathname}`);
  }
  for (const path of ["/api/today", "/api/money", "/api/export"]) {
    check([401, 403].includes((await tablet.request.get(`${APP}${path}`)).status()), "API fechada: " + path);
  }
  const body = await (await tablet.request.get(`${APP}/api/kids`)).text();
  check(!/Energia|Férias|Teste Casa/.test(body), "nada dos adultos na resposta");
  await tablet.getByRole("heading", { name: "Lia", exact: true }).waitFor();
  step("o aparelho da criança entra com o código, sem conta, e só abre as missões");

  const mission = (page, title) => page.getByRole("button", { name: new RegExp(`^${title}`) });
  const checks = () => count("select 1 from mission_checks mc join items i on i.id=mc.mission_id join space_members m on m.id=(i.data->>'member_id')::uuid join spaces s on s.id=m.space_id where s.owner_id=$1 and mc.status='pending'", [A.id]);
  use(tablet);
  await mission(tablet, "Guardar brinquedos").click();
  await mission(tablet, "Guardar brinquedos").getByText("Aguardando um adulto olhar").waitFor();
  await until(async () => (await checks()) === 1, "chegou ao banco");
  step("marca uma missão no aparelho dela");

  // ---------- sem internet ----------
  const cached = (page) =>
    page.evaluate(async () => {
      const urls = [];
      for (const name of await caches.keys()) {
        for (const r of await (await caches.open(name)).keys()) urls.push(new URL(r.url).pathname);
      }
      return urls;
    });
  await until(async () => (await cached(tablet)).includes("/kids"), "tela guardada");
  check(!(await cached(tablet)).some((p) => ["/hoje", "/listas", "/tarefas", "/habitos"].includes(p)), "sem telas de adulto");
  await tablet.waitForTimeout(1500);
  await tablet.context().setOffline(true);
  await tablet.reload();
  await tablet.getByRole("heading", { name: "Lia", exact: true }).waitFor();
  await tablet.getByText("Sem internet.", { exact: false }).waitFor();
  await mission(tablet, "Regar a horta toda").click();
  await mission(tablet, "Regar a horta toda").getByText("Guardado. Vou avisar um adulto.").waitFor();
  await tablet.reload();
  await mission(tablet, "Regar a horta toda").getByText("Guardado. Vou avisar um adulto.").waitFor();
  await tablet.goto(`${APP}/hoje`);
  await tablet.waitForURL(`${APP}/kids`);
  check((await checks()) === 1, "ainda não enviado");
  if (SHOTS) await tablet.screenshot({ path: `${SHOTS}/kids-offline.png`, fullPage: true });
  await tablet.context().setOffline(false);
  await until(async () => (await checks()) === 2, "enviado quando a internet voltou");
  await mission(tablet, "Regar a horta toda").getByText("Aguardando um adulto olhar").waitFor();
  step("sem internet abre, marca e envia quando a conexão volta");

  // ---------- aviso e aprovação ----------
  use(a);
  await a.goto(`${APP}/hoje`);
  await a.getByText("2 missões aguardando a sua aprovação").waitFor();
  await a.goto(`${APP}/espacos`);
  await family().getByText("2 aguardando aprovação").waitFor();
  use(c);
  await c.goto(`${APP}/tarefas`);
  await c.reload();
  await c.getByRole("button", { name: "Nova tarefa", exact: true }).first().waitFor();
  await c.waitForTimeout(1500);
  check((await c.getByText("aguardando a sua aprovação").count()) === 0, "membro não recebe o aviso");
  use(a);
  await a.goto(kidsPage);
  await a.getByRole("button", { name: "Aprovar Guardar brinquedos" }).click();
  await lia().getByText("10 pontos", { exact: true }).waitFor();
  await a.getByRole("button", { name: "Aprovar Regar a horta toda" }).click();
  await lia().getByText("12 pontos", { exact: true }).waitFor();
  use(tablet);
  await tablet.reload();
  await mission(tablet, "Guardar brinquedos").getByText("Muito bem! +10 pontos").waitFor();
  await mission(tablet, "Regar a horta toda").getByText("Muito bem! +2 pontos").waitFor();
  step("o responsável é avisado; a aprovação respeita o novo teto e aparece no aparelho");

  // ---------- desligar ----------
  use(a);
  await a.goto(kidsPage);
  const box = await reveal(lia(), a, "Aparelho próprio de Lia (1)");
  await box.getByText(/Conectado em/).waitFor();
  await box.getByRole("button", { name: "Desligar o aparelho 1" }).click();
  await until(async () => (await count("select 1 from kids_devices d join space_members m on m.id=d.member_id join spaces s on s.id=m.space_id where s.owner_id=$1 and d.revoked_at is null", [A.id])) === 0, "desligado");
  use(tablet);
  await tablet.reload();
  await tablet.getByText("Este aparelho foi desconectado.").waitFor();
  check((await tablet.evaluate(() => localStorage.getItem("aurevo-kids"))) === null, "dados apagados do aparelho");
  check(!(await tablet.context().cookies()).some((k) => k.name === "aurevo_kids_device"), "segredo apagado");
  await until(async () => true, "ok");
  await tablet.getByRole("link", { name: "Tenho um código" }).click();
  await tablet.waitForURL(`${APP}/kids/parear`);
  step("o responsável desliga o aparelho, que apaga o que tinha");

  use(a);
  await a.goto(kidsPage);
  await lia().locator("summary").getByText("Aparelho próprio de Lia", { exact: true }).click();
  const second = await newCode();
  use(tablet);
  await tablet.getByLabel("Código").fill(second.toLowerCase());
  await tablet.getByRole("button", { name: "Conectar este aparelho" }).click();
  await tablet.waitForURL(`${APP}/kids`);
  await tablet.getByRole("heading", { name: "Lia", exact: true }).waitFor();
  await tablet.locator("summary").getByText("Sou responsável", { exact: true }).click();
  await tablet.getByRole("button", { name: "Desconectar este aparelho" }).click();
  await tablet.waitForURL(`${APP}/entrar`);
  await tablet.goto(`${APP}/kids`);
  await tablet.waitForURL(`${APP}/entrar`);
  step("o próprio aparelho também se desconecta");

  // ---------- no aparelho do responsável: outra aba e sem internet ----------
  use(a);
  await a.goto(kidsPage);
  const pin = await reveal(section(a, "PIN do responsável"), a, "Criar PIN");
  await pin.getByLabel("Novo PIN (4 números)").fill("2580");
  await pin.getByLabel("Repita o PIN").fill("2580");
  await pin.getByRole("button", { name: "Salvar PIN" }).click();
  // O título do bloco muda ao salvar: procurar na seção, não pelo título antigo.
  await a.getByText("PIN salvo.").waitFor();
  await addMission("Ler uma história", "3");
  const otherTab = await a.context().newPage();
  await otherTab.goto(`${APP}/dinheiro`);
  await otherTab.getByRole("heading", { name: "Contas a pagar" }).waitFor();
  await lia().getByRole("button", { name: "Entrar no modo criança" }).click();
  await a.waitForURL(`${APP}/kids`);
  await otherTab.waitForURL(`${APP}/kids`);
  await otherTab.close();
  step("entrar no modo criança trava também a outra aba aberta");

  await a.getByRole("heading", { name: "Lia", exact: true }).waitFor();
  await until(async () => (await cached(a)).includes("/kids"), "tela guardada no aparelho do adulto");
  await a.waitForTimeout(1500);
  await a.context().setOffline(true);
  await a.reload();
  await mission(a, "Ler uma história").click();
  await mission(a, "Ler uma história").getByText("Guardado. Vou avisar um adulto.").waitFor();
  const exit = await reveal(a, a, "Sou responsável");
  await exit.getByLabel("PIN", { exact: true }).fill("2580");
  await exit.getByRole("button", { name: "Voltar ao modo adulto" }).click();
  await exit.getByText("Para sair, é preciso estar com internet.").waitFor();
  await a.context().setOffline(false);
  await until(async () => (await checks()) === 1, "enviado");
  await exit.getByLabel("PIN", { exact: true }).fill("2580");
  await exit.getByRole("button", { name: "Voltar ao modo adulto" }).click();
  await a.waitForURL(kidsPage);
  await lia().getByText(/Extra, 3 pontos .* Aguardando aprovação/).waitFor();
  check(!(await cached(a)).includes("/kids"), "a tela da criança sai do aparelho");
  check((await a.evaluate(() => localStorage.getItem("aurevo-kids"))) === null, "dados da criança apagados");
  step("no aparelho do responsável também marca sem internet e envia");

  // ---------- o último adulto leva o que é dele ----------
  use(b);
  await b.goto(`${APP}/espacos`);
  await b.getByRole("button", { name: "Sair da Família" }).click();
  await b.getByRole("button", { name: "Criar espaço da Família" }).waitFor();
  use(c);
  await c.goto(`${APP}/espacos`);
  await c.getByRole("button", { name: "Sair da Família" }).click();
  await c.getByRole("button", { name: "Criar espaço da Família" }).waitFor();
  use(a);
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Sair da Família" }).click();
  await a.getByRole("button", { name: "Criar espaço da Família" }).waitFor();
  check(a.questions.at(-1).includes("voltam a ser só suas"), "avisa o que volta");
  check((await count("select 1 from items i join spaces s on s.id=i.space_id where i.title='Energia' and i.owner_id=$1 and s.kind='personal'", [A.id])) >= 1, "conta voltou");
  check((await count("select 1 from goals where owner_id=$1 and name='Férias' and space_id is null", [A.id])) === 1, "meta voltou");
  await a.goto(`${APP}/dinheiro/planejamento`);
  await section(a, "Metas").getByText("Férias", { exact: true }).first().waitFor();
  step("o último adulto leva de volta as próprias contas e metas");
});
