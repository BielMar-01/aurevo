import { randomUUID } from "node:crypto";
import { closeModal, habitModal, itemModal, openModal, taskModal, openTask, openRow } from "./modals.mjs";
import { check, reveal, run, section, SHOTS, step, until } from "./harness.mjs";

await run(3132, async ({ APP, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Família A");
  const B = await createUser("Teste Família B");
  const C = await createUser("Teste Família C");
  const use = (page) => (state.current = page);
  const row = (page, title) => page.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
  const item = async (title) =>
    (await rows("select s.kind, i.visibility from items i join spaces s on s.id=i.space_id where i.title=$1 and i.owner_id=$2 and i.deleted_at is null", [title, A.id]))[0];

  // ---------- família e papéis ----------
  const a = await signedIn(A);
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço da Família" }).click();
  const family = section(a, "Família");
  const codeFor = async (role, button) => {
    await family.getByRole("button", { name: button }).click();
    const code = (await family.locator(`p[data-invite="${role}"]`).innerText()).trim();
    check(/^AUR-[A-HJ-NP-Z2-9]{8}$/.test(code), "formato do código");
    return code;
  };
  const guardianCode = await codeFor("guardian", "Convidar responsável");
  const memberCode = await codeFor("member", "Convidar membro");
  check(guardianCode !== memberCode, "um convite por papel");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/familia-convites.png`, fullPage: true });

  const join = async (user, code, role) => {
    const page = await device();
    await page.goto(`${APP}/convite/${code}`);
    await page.waitForURL(`${APP}/entrar`);
    await submitLogin(page, user);
    await page.waitForURL(`${APP}/convite/${code}`);
    await page.getByRole("heading", { name: "Teste Família A convidou você para uma Família" }).waitFor();
    await page.locator("strong").getByText(role, { exact: true }).waitFor();
    await page.getByRole("button", { name: "Entrar na Família" }).click();
    await page.waitForURL(`${APP}/espacos`);
    return page;
  };
  const b = await join(B, guardianCode, "Responsável");
  const c = await join(C, memberCode, "Membro");
  await c.getByRole("list", { name: "Pessoas da Família" }).getByText("Teste Família B").waitFor();
  step("convites por papel: cada pessoa vê o papel antes de entrar");

  check((await c.getByRole("link", { name: "Modo Kids" }).count()) === 0, "membro sem Modo Kids");
  check((await section(c, "Família").getByRole("button", { name: /Convidar/ }).count()) === 0, "membro não convida");
  check((await section(c, "Família").getByRole("button", { name: /^Remover/ }).count()) === 0, "membro não remove");
  await c.goto(`${APP}/espacos/familia/kids`);
  await c.waitForURL(`${APP}/espacos`);
  use(b);
  await b.reload();
  await section(b, "Família").getByRole("link", { name: "Modo Kids" }).waitFor();
  check((await b.getByRole("button", { name: "Convidar responsável" }).count()) === 0, "responsável não convida responsável");
  check((await section(b, "Família").getByRole("button", { name: /^Remover/ }).count()) === 0, "responsável não remove");
  step("Membro não administra; Responsável cuida do Modo Kids, mas só o Dono convida Responsável");

  // ---------- compartilhar ----------
  use(a);
  await a.goto(`${APP}/tarefas`);
  const addTask = async (title, who) => {
    await (await taskModal(a)).getByLabel("O que precisa fazer").fill(title);
    await a.getByRole("dialog", { name: "Nova tarefa" }).getByLabel("Quem vê", { exact: true }).selectOption({ label: who });
    await a.getByRole("dialog", { name: "Nova tarefa" }).getByRole("button", { name: "Adicionar" }).click();
    await row(a, title).waitFor();
  };
  await addTask("Regar as plantas", "Família");
  await addTask("Surpresa de A", "Só você");
  await until(async () => (await item("Regar as plantas"))?.kind === "family" && (await item("Surpresa de A"))?.kind === "personal", "gravadas");
  use(c);
  await c.goto(`${APP}/tarefas`);
  await row(c, "Regar as plantas").getByText("por Teste Família A").waitFor();
  await row(c, "Regar as plantas").getByText("Família", { exact: true }).waitFor();
  check((await c.getByText("Surpresa de A").count()) === 0, "membro não vê o privado");
  await c.getByRole("button", { name: "Concluir: Regar as plantas" }).click();
  await c.getByRole("button", { name: "Reabrir: Regar as plantas" }).waitFor();
  step("tarefa da família: os outros veem e concluem; o privado não aparece");

  use(a);
  await a.goto(`${APP}/listas#familia`);
  await a.getByText(/Você e .*Teste Família B.* veem estas listas\./).waitFor();
  await (await itemModal(a)).getByLabel("Novo item").fill("Sabão da casa");
  await a.getByRole("dialog").getByRole("button", { name: "Adicionar", exact: true }).click();
  await a.getByRole("dialog").getByText("Entrou na lista: Sabão da casa").waitFor();
  await closeModal(a);
  await until(async () => (await item("Sabão da casa"))?.kind === "family", "item da família");
  use(c);
  await c.goto(`${APP}/listas#familia`);
  await row(c, "Sabão da casa").getByText("por Teste Família A").waitFor();
  use(a);
  await a.getByRole("button", { name: "Editar: Sabão da casa" }).click();
  await a.getByRole("button", { name: "Deixar só para você: Sabão da casa" }).click();
  await until(async () => (await item("Sabão da casa")).kind === "personal", "voltou a ser privado");
  use(c);
  await c.reload();
  await c.getByRole("group", { name: "Escolher lista" }).waitFor();
  await until(async () => (await c.getByText("Sabão da casa").count()) === 0, "deixa de ver");
  step("lista da família compartilha e volta a ser privada");

  use(a);
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço do Casal" }).click();
  await a.getByRole("button", { name: "Gerar convite" }).waitFor();
  await a.goto(`${APP}/tarefas`);
  await a.reload();
  await openTask(a, "Surpresa de A");
  await a.getByRole("button", { name: "Editar: Surpresa de A" }).click();
  const who = a.getByLabel("Quem vê: Surpresa de A");
  await who.selectOption({ label: "Casal" });
  await until(async () => (await item("Surpresa de A")).kind === "couple", "foi para o casal");
  await who.selectOption({ label: "Família" });
  await until(async () => (await item("Surpresa de A")).kind === "family", "foi para a família");
  await who.selectOption({ label: "Só você" });
  await until(async () => (await item("Surpresa de A")).kind === "personal", "voltou");
  await closeModal(a);
  step("com Casal e Família, dá para escolher quem vê cada item");

  // ---------- perfil de criança, missões e recompensas ----------
  const guardianPage = `${APP}/espacos/familia/kids`;
  await a.goto(guardianPage);
  const profiles = await reveal(section(a, "Perfis de criança"), a, "Adicionar criança");
  await profiles.getByLabel("Nome ou apelido").fill("Lia");
  await profiles.getByRole("button", { name: "Criar perfil" }).click();
  await a.waitForTimeout(800);
  const children = () => rows("select m.id, m.consent_by, m.guardian_consent_at from space_members m join spaces s on s.id=m.space_id where s.owner_id=$1 and m.role='dependent'", [A.id]);
  check((await children()).length === 0, "sem consentimento não cria");
  await profiles.getByLabel(/Sou responsável legal/).check();
  await profiles.getByRole("button", { name: "Criar perfil" }).click();
  const lia = section(a, "Lia");
  await lia.getByText("0 pontos", { exact: true }).waitFor();
  const [child] = await children();
  check(child.consent_by === A.id && child.guardian_consent_at, "consentimento registrado");
  step("perfil de criança só com consentimento, que fica registrado com autor e data");

  const addMission = async (title, kind, points) => {
    const box = await reveal(lia, a, "Nova missão para Lia");
    await box.getByLabel("Missão", { exact: true }).fill(title);
    await box.getByLabel("Tipo de missão").selectOption(kind);
    if (points) await box.getByLabel("Pontos").fill(points);
    await box.getByLabel("Quando").selectOption("daily");
    await box.getByRole("button", { name: "Criar missão" }).click();
    await lia.getByRole("listitem").filter({ hasText: title }).waitFor();
  };
  await addMission("Escovar os dentes", "duty");
  await addMission("Arrumar a cama", "extra", "10");
  await addMission("Ler um livro", "extra", "25");
  const shop = section(a, "Loja de recompensas");
  const reward = await reveal(shop, a, "Nova recompensa");
  await reward.getByLabel("Recompensa", { exact: true }).fill("Passeio");
  await reward.getByLabel("Preço em pontos").fill("20");
  await reward.getByLabel(/Se for dinheiro/).fill("15,00");
  await reward.getByRole("button", { name: "Criar recompensa" }).click();
  await shop.getByText("20 pontos · crédito de R$ 15,00").waitFor();
  step("cria obrigação sem pontos, missões extras e recompensa");

  await lia.getByRole("button", { name: "Entrar no modo criança" }).click();
  await lia.getByText("Antes, crie o PIN para voltar ao modo adulto.").waitFor();
  const pinBox = await reveal(section(a, "PIN do responsável"), a, "Criar PIN");
  await pinBox.getByLabel("Novo PIN (4 números)").fill("4821");
  await pinBox.getByLabel("Repita o PIN").fill("4822");
  await pinBox.getByRole("button", { name: "Salvar PIN" }).click();
  await pinBox.getByText("Os dois PINs não são iguais.").waitFor();
  await pinBox.getByLabel("Novo PIN (4 números)").fill("4821");
  await pinBox.getByLabel("Repita o PIN").fill("4821");
  await pinBox.getByRole("button", { name: "Salvar PIN" }).click();
  // O título do bloco muda ao salvar: procurar na seção, não pelo título antigo.
  await a.getByText("PIN salvo.").waitFor();
  // O modal fecha, e a confirmação continua visível depois que a página atualiza.
  await section(a, "PIN do responsável").getByText(/É pedido para sair do modo criança/).waitFor();
  await a.waitForTimeout(1500);
  check(await a.getByText("PIN salvo.").isVisible(), "a confirmação do PIN continua visível");
  check((await a.getByRole("dialog").count()) === 0, "o modal fechou");
  const [stored] = await rows("select * from kids_pins where user_id=$1", [A.id]);
  check(!Object.values(stored).includes("4821"), "PIN não é guardado como texto");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/kids-responsavel.png`, fullPage: true });
  step("sem PIN não entra no modo criança; o PIN não é guardado como texto");

  // ---------- modo criança ----------
  const cached = () =>
    a.evaluate(async () => {
      const urls = [];
      for (const name of await caches.keys()) {
        for (const r of await (await caches.open(name)).keys()) urls.push(new URL(r.url).pathname);
      }
      return urls;
    });
  await a.goto(`${APP}/tarefas`);
  await until(async () => (await cached()).includes("/hoje"), "Hoje guardado antes de travar");
  await a.goto(guardianPage);
  const enter = async () => {
    await section(a, "Lia").getByRole("button", { name: "Entrar no modo criança" }).click();
    await a.waitForURL(`${APP}/kids`);
    await a.getByRole("heading", { name: "Lia", exact: true }).waitFor();
  };
  await enter();
  check(a.questions.at(-1).includes("PIN"), "avisa que precisa do PIN para voltar");
  const shells = await cached();
  check(!shells.some((p) => ["/hoje", "/listas", "/tarefas", "/habitos"].includes(p)), "telas do adulto saem do aparelho: " + shells.join(","));
  check((await a.locator("a[href]").count()) === 0, "sem links para outras telas");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/kids-crianca.png`, fullPage: true });

  for (const path of ["/", "/hoje", "/dinheiro", "/dinheiro/lancamentos", "/lancar", "/listas", "/tarefas", "/habitos", "/espacos", "/espacos/familia/kids", "/assistente", "/entrar", "/convite/AUR-ABCDEFGH"]) {
    await a.goto(`${APP}${path}`);
    check(new URL(a.url()).pathname === "/kids", `${path} abriu ${new URL(a.url()).pathname}`);
  }
  for (const path of ["/api/today", "/api/money", "/api/export", "/api/export?formato=csv"]) {
    const res = await a.request.get(`${APP}${path}`);
    check(res.status() === 403 && !(await res.text()).includes("Regar"), `${path}: ${res.status()}`);
  }
  const post = await a.request.post(`${APP}/api/sync`, {
    data: { userId: A.id, operations: [{ id: randomUUID(), itemId: randomUUID(), type: "create", kind: "task", title: "Criada no modo criança", dueAt: null, createdAt: new Date().toISOString() }] },
    headers: { origin: APP },
  });
  check(post.status() === 403 && (await post.json()).error === "kids_mode", "sync: " + post.status() + " " + (await post.text()));
  check((await item("Criada no modo criança")) === undefined, "nada gravado pela API travada");
  step("travado: toda tela volta para /kids e a API do adulto responde 403");

  await a.context().setOffline(true);
  await a.goto(`${APP}/hoje`).catch(() => {});
  const offlineText = await a.locator("body").innerText().catch(() => "");
  check(!offlineText.includes("Regar as plantas") && !offlineText.includes("Surpresa de A"), "sem rede não mostra dados do adulto");
  await a.context().setOffline(false);
  await a.goto(`${APP}/kids`);
  step("sem rede, os dados do adulto não aparecem");

  const mission = (title) => a.getByRole("button", { name: new RegExp(`^${title}`) });
  await mission("Arrumar a cama").click();
  await mission("Arrumar a cama").getByText("Aguardando um adulto olhar").waitFor();
  await mission("Arrumar a cama").click();
  await mission("Arrumar a cama").getByText("Vale 10 pontos").waitFor();
  for (const title of ["Arrumar a cama", "Ler um livro", "Escovar os dentes"]) {
    await mission(title).click();
    await mission(title).getByText("Aguardando um adulto olhar").waitFor();
  }
  check((await rows("select count(*)::int n from point_ledger where member_id=$1", [child.id]))[0].n === 0, "marcar não dá pontos");
  step("a criança marca e desmarca; marcar não dá pontos");

  // ---------- sair com PIN ----------
  const openExit = async () => {
    const details = a.locator("details").filter({ has: a.getByText("Sou responsável", { exact: true }) });
    if ((await details.getAttribute("open")) === null) await details.locator("summary").click();
    return details;
  };
  const tryExit = async (label, secret) => {
    const box = await openExit();
    await box.getByLabel(label, { exact: true }).fill(secret);
    await box.getByRole("button", { name: "Voltar ao modo adulto" }).click();
    return box;
  };
  await (await tryExit("PIN", "0000")).getByText("PIN incorreto.").waitFor();
  await tryExit("PIN", "4821");
  await a.waitForURL(guardianPage);
  step("PIN errado não destrava; o certo volta ao adulto");

  // ---------- aprovação ----------
  const entry = (title) => section(a, "Lia").getByRole("listitem").filter({ hasText: title });
  await a.getByRole("button", { name: "Aprovar Arrumar a cama" }).click();
  await entry("Arrumar a cama").getByText("Aprovada (+10)").waitFor();
  await a.getByRole("button", { name: "Aprovar Ler um livro" }).click();
  await entry("Ler um livro").getByText("Aprovada (+20) (teto do dia)").waitFor();
  await a.getByRole("button", { name: "Pedir para refazer Escovar os dentes" }).click();
  await entry("Escovar os dentes").getByText("Para fazer de novo").waitFor();
  await section(a, "Lia").getByText("30 pontos", { exact: true }).waitFor();
  await section(a, "Lia").getByText("Hoje: 30 de 30 pontos do teto diário.").waitFor();
  step("aprovar dá os pontos até o teto do dia; refazer devolve a missão");

  const trade = await reveal(section(a, "Lia"), a, "Trocar pontos de Lia");
  await trade.getByRole("button", { name: "Confirmar troca" }).click();
  await section(a, "Lia").getByText("10 pontos", { exact: true }).waitFor();
  const credits = section(a, "Créditos a pagar");
  await credits.getByText("Lia: R$ 15,00").waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/kids-aprovado.png`, fullPage: true });
  await credits.getByRole("button", { name: "Marcar como pago" }).click();
  await credits.waitFor({ state: "detached" });
  check((await section(a, "Lia").getByText("Trocar pontos de Lia").count()) === 0, "sem saldo não oferece troca");
  step("troca desconta os pontos, anota o crédito e marca como pago");

  use(b);
  await b.goto(guardianPage);
  await section(b, "Lia").getByText("10 pontos", { exact: true }).waitFor();
  step("o outro Responsável vê o mesmo saldo");

  // ---------- bloqueio do PIN e senha ----------
  use(a);
  await enter();
  await mission("Escovar os dentes").getByText(/Vamos tentar de novo/).waitFor();
  await mission("Arrumar a cama").getByText("Muito bem! +10 pontos").waitFor();
  check(await mission("Arrumar a cama").isDisabled(), "aprovada não é desmarcada pela criança");
  for (let i = 1; i <= 5; i++) {
    const box = await tryExit("PIN", "1111");
    await box.getByRole("alert").getByText(i < 5 ? "PIN incorreto." : /Muitas tentativas/).waitFor();
    await until(async () => (await box.getByLabel("PIN", { exact: true }).inputValue()) === "", "campo limpo");
  }
  await (await tryExit("PIN", "4821")).getByText(/Muitas tentativas/).waitFor();
  await a.goto(`${APP}/dinheiro`);
  check(new URL(a.url()).pathname === "/kids", "continua travado");
  step("5 erros bloqueiam o PIN, mesmo digitando o certo depois");

  const box = await openExit();
  await box.getByRole("button", { name: "Esqueci o PIN" }).click();
  await (await tryExit("Senha da conta", "senha-errada")).getByText("Senha incorreta.").waitFor();
  await tryExit("Senha da conta", A.password);
  await a.waitForURL(guardianPage);
  await a.goto(`${APP}/dinheiro`);
  check(new URL(a.url()).pathname === "/dinheiro", "destravado");
  step("quem esqueceu o PIN sai com a senha da conta");

  // ---------- remover perfil, membro e família ----------
  await a.goto(guardianPage);
  await a.getByRole("button", { name: "Remover perfil de Lia" }).click();
  await section(a, "Lia").waitFor({ state: "detached" });
  check(a.questions.at(-1).includes("apagados de vez"), "avisa que apaga tudo");
  const [left] = await rows(
    `select (select count(*) from space_members where id=$1)::int + (select count(*) from point_ledger where member_id=$1)::int
      + (select count(*) from items where kind='kid_mission' and data->>'member_id'=$1::text)::int
      + (select count(*) from mission_checks c join items i on i.id=c.mission_id where i.owner_id=$2)::int as n`,
    [child.id, A.id],
  );
  check(left.n === 0, "sobrou dado da criança: " + left.n);
  step("remover o perfil apaga missões, pontos e histórico");

  await a.goto(`${APP}/espacos`);
  await openRow(a.getByRole("list", { name: "Pessoas da Família" }), a, "Teste Família C");
  await a.getByRole("button", { name: "Remover Teste Família C" }).click();
  await a.getByRole("list", { name: "Pessoas da Família" }).getByRole("listitem").filter({ hasText: "Teste Família C" }).waitFor({ state: "detached" });
  use(c);
  await c.goto(`${APP}/espacos`);
  await c.getByRole("button", { name: "Criar espaço da Família" }).waitFor();
  await c.goto(`${APP}/tarefas`);
  await c.reload();
  await c.getByRole("button", { name: "Nova tarefa", exact: true }).first().waitFor();
  await until(async () => (await c.getByText("Regar as plantas").count()) === 0, "removido deixa de ver");
  step("quem é removido deixa de ver o que é da família");

  use(a);
  await a.getByRole("button", { name: "Sair da Família" }).click();
  await a.getByRole("button", { name: "Criar espaço da Família" }).waitFor();
  use(b);
  await b.goto(`${APP}/espacos`);
  await section(b, "Família").getByText("Você", { exact: true }).waitFor();
  await b.getByRole("button", { name: "Convidar responsável" }).waitFor();
  await b.getByRole("button", { name: "Sair da Família" }).click();
  await b.getByRole("button", { name: "Criar espaço da Família" }).waitFor();
  check(b.questions.at(-1).includes("serão apagados"), "avisa que o espaço é apagado");
  step("se o Dono sai, o Responsável assume; o último a sair apaga o espaço");
});
