// Base: visual, tema, menu recolhível, sair, perfil, foto privada, dias ativos e registro de falhas.
import { check, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, habitModal, itemModal, openModal, taskModal } from "./modals.mjs";

await run(3142, async ({ APP, db, rows, createUser, device, signedIn, state }) => {
  const A = await createUser("Teste Base A");
  const B = await createUser("Teste Base B");
  const use = (page) => (state.current = page);
  const files = async (user) =>
    rows("select name, metadata->>'mimetype' as type, (metadata->>'size')::int as size from storage.objects where bucket_id='avatars' and name like $1", [`${user.id}/%`]);
  /** O que a pessoa enxerga no armazenamento, com a mesma regra que a API usa. */
  const visibleTo = async (viewer, owner) => {
    await db.query("begin");
    try {
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: viewer.id, role: "authenticated" })]);
      await db.query("set local role authenticated");
      return (await db.query("select 1 from storage.objects where bucket_id='avatars' and name like $1", [`${owner.id}/%`])).rowCount;
    } finally {
      await db.query("rollback");
    }
  };

  // Aparelho no escuro: mesmo assim o padrão é o claro.
  const a = await signedIn(A);
  await a.emulateMedia({ colorScheme: "dark" });
  await a.reload();
  const theme = () => a.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor]);
  check((await theme()).join() === "light,rgb(243, 238, 226)", "claro por padrão: " + (await theme()));
  await a.getByRole("heading", { level: 1, name: /^Hoje/ }).waitFor();
  await a.getByText(/(Bom dia|Boa tarde|Boa noite), Teste\. Tudo em dia por hoje\./).waitFor();
  const fonts = await a.evaluate(async () => { await document.fonts.ready; return [getComputedStyle(document.querySelector("h1")).fontFamily, getComputedStyle(document.body).fontFamily]; });
  check(/Georgia/.test(fonts[0]) && /Segoe UI/.test(fonts[1]), "fontes novas: " + fonts.join(" / "));
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/base-hoje.png` });
  step("visual novo, em modo claro por padrão mesmo com o aparelho no escuro");

  await a.getByRole("link", { name: "Configurações", exact: true }).click();
  await a.waitForURL(`${APP}/configuracoes`);
  await a.getByRole("link", { name: /^Aparência/ }).click();
  await a.waitForURL(`${APP}/configuracoes/aparencia`);
  const chooser = a.getByRole("group", { name: "Tema" });
  await chooser.getByRole("button", { name: "Escuro" }).click();
  await chooser.getByRole("button", { name: "Escuro", pressed: true }).waitFor();
  check((await theme()).join() === "dark,rgb(21, 26, 35)", "escuro: " + (await theme()));
  await a.reload();
  await chooser.getByRole("button", { name: "Escuro", pressed: true }).waitFor();
  check((await theme())[0] === "dark", "continua escuro");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/base-escuro.png`, fullPage: true });
  await chooser.getByRole("button", { name: "Automático" }).click();
  check((await theme())[1] === "rgb(21, 26, 35)", "automático segue o aparelho no escuro");
  await a.emulateMedia({ colorScheme: "light" });
  await until(async () => (await theme())[1] === "rgb(243, 238, 226)", "automático segue o aparelho no claro");
  await chooser.getByRole("button", { name: "Claro" }).click();
  step("tema Claro, Escuro ou Automático, lembrado no aparelho");

  // ---------- perfil ----------
  await a.goto(`${APP}/perfil`);
  await a.getByText(A.email).waitFor();
  await a.getByText("Conta criada em").waitFor();
  const days = section(a, "Dias ativos");
  const count = () => days.locator("dd").first().innerText();
  check((await count()) === "0", "entrar não conta como dia ativo");
  await a.goto(`${APP}/tarefas`);
  await (await taskModal(a)).getByLabel("O que precisa fazer").fill("Regar as plantas");
  await a.getByRole("dialog", { name: "Nova tarefa" }).getByRole("button", { name: "Adicionar" }).click();
  await until(async () => (await rows("select 1 from activity_days where user_id=$1", [A.id])).length === 1, "dia ativo gravado");
  await a.goto(`${APP}/perfil`);
  check((await count()) === "1", "um dia ativo");
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço do Casal" }).click();
  await a.getByRole("button", { name: "Gerar convite" }).waitFor();
  await a.goto(`${APP}/perfil`);
  await a.getByLabel("Seu nome").fill("Alex de Teste");
  await a.getByRole("button", { name: "Salvar nome" }).click();
  await a.getByText("Nome salvo.").waitFor();
  await until(async () => (await a.getByLabel("Seu nome").inputValue()) === "Alex de Teste", "campo mostra o salvo: " + (await a.getByLabel("Seu nome").inputValue()));
  await a.waitForTimeout(1500);
  check((await a.getByLabel("Seu nome").inputValue()) === "Alex de Teste" && (await a.getByText("Nome salvo.").isVisible()), "o campo e a confirmação continuam");
  const names = await rows("select distinct display_name from space_members where user_id=$1", [A.id]);
  check(names.length === 1 && names[0].display_name === "Alex de Teste", "nome muda nos espaços");
  step("perfil mostra o cadastro, troca o nome em todo lugar e conta dias ativos");

  // ---------- foto ----------
  const picture = Buffer.from(
    (await a.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600; canvas.height = 900;
      const g = canvas.getContext("2d");
      g.fillStyle = "#2747a8"; g.fillRect(0, 0, 1600, 900);
      g.fillStyle = "#f2d45c"; g.beginPath(); g.arc(800, 450, 300, 0, 7); g.fill();
      return canvas.toDataURL("image/png");
    })).split(",")[1], "base64");
  const upload = () => a.locator('input[type="file"]').setInputFiles({ name: "eu.png", mimeType: "image/png", buffer: picture });
  await upload();
  await a.getByText("Foto salva.").waitFor();
  const [first] = await files(A);
  check(first && first.type === "image/jpeg" && first.size < 300 * 1024, "guardada como JPEG pequeno: " + JSON.stringify(first));
  const shown = () => a.evaluate(() => [...document.querySelectorAll("img[data-photo]")].map((i) => i.naturalWidth));
  await until(async () => (await shown()).includes(512), "foto na tela, em 512 px: " + (await shown()));
  const response = await a.request.get(`${APP}/api/profile/photo`);
  check(response.status() === 200 && response.headers()["content-type"] === "image/jpeg" && response.headers()["cache-control"] === "no-store", "foto servida sem cache");
  check((await visibleTo(A, A)) === 1 && (await visibleTo(B, A)) === 0, "só a própria pessoa enxerga o arquivo");
  const b = await signedIn(B);
  check((await b.request.get(`${APP}/api/profile/photo`)).status() === 404, "a outra conta não recebe foto");
  check((await fetch(`${APP}/api/profile/photo`)).status === 401, "sem sessão: 401");
  use(a);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/base-perfil.png`, fullPage: true });
  await upload();
  await until(async () => { const now = await files(A); return now.length === 1 && now[0].name !== first.name; }, "a anterior sai");
  step("foto reduzida no aparelho, privada, e a troca não deixa a antiga guardada");

  const post = (body, headers) => a.request.post(`${APP}/api/profile/photo`, { data: body, headers });
  check((await post(Buffer.from("<svg onload=alert(1)>".repeat(20)), { "content-type": "image/jpeg", origin: APP })).status() === 400, "não é JPEG: 400");
  check((await post(Buffer.alloc(400 * 1024, 0xff), { "content-type": "image/jpeg", origin: APP })).status() === 413, "grande demais: 413");
  check((await post(picture, { "content-type": "image/jpeg", origin: "https://outro.example" })).status() === 403, "outra origem: 403");
  check((await files(A)).length === 1, "nada gravado");
  a.once("dialog", () => {});
  await a.getByRole("button", { name: "Remover foto" }).click();
  await a.getByText("Foto removida.").waitFor();
  check((await files(A)).length === 0, "arquivo apagado");
  await until(async () => (await shown()).length === 0, "volta o ícone");
  step("recusa o que não é foto e remover apaga o arquivo");

  // ---------- registro de falhas ----------
  await a.goto(`${APP}/hoje`);
  await a.getByRole("heading", { level: 1 }).waitFor();
  await a.evaluate(() => window.dispatchEvent(new ErrorEvent("error", {
    message: 'Falha de teste "Consulta secreta" de ana@exemplo.com 987654',
    error: new Error('Falha de teste "Consulta secreta"'),
  })));
  await until(async () => (await rows("select 1 from app_errors where user_id=$1", [A.id])).length === 1, "falha anotada");
  const [entry] = await rows("select * from app_errors where user_id=$1", [A.id]);
  const text = `${entry.message} ${entry.detail ?? ""}`;
  check(entry.screen === "/hoje" && entry.source === "screen" && entry.message.startsWith("Falha de teste"), JSON.stringify(entry));
  check(!/Consulta secreta|ana@exemplo|987654/.test(text), "sem conteúdo: " + text);
  check((await rows("select 1 from app_errors where user_id=$1", [B.id])).length === 0, "entrar não gera registro");
  await a.goto(`${APP}/perfil/falhas`);
  await a.getByText("Você vê só as suas falhas.", { exact: false }).waitFor();
  await a.getByRole("list", { name: "Falhas" }).getByText(/Falha de teste/).first().waitFor();
  use(b);
  await b.goto(`${APP}/perfil/falhas`);
  await b.getByText("Nenhuma falha registrada.").waitFor();
  const forged = await b.request.post(`${APP}/api/errors`, { data: { source: "x", screen: "/", message: "y" }, headers: { origin: APP } });
  check(forged.status() === 400, "relato inválido: 400");
  check((await fetch(`${APP}/api/errors`, { method: "POST", headers: { origin: APP, "content-type": "application/json" }, body: "{}" })).status === 401, "sem sessão: 401");
  step("falhas anotadas sem o conteúdo; cada pessoa vê as suas; entrar e sair não registram");

  // ---------- menu lateral e sair ----------
  use(a);
  await a.setViewportSize({ width: 1280, height: 860 });
  await a.goto(`${APP}/hoje`);
  const nav = a.getByRole("navigation", { name: "Principal" });
  const width = async () => Math.round((await nav.boundingBox()).width);
  check((await width()) === 232, "menu aberto: " + (await width()));
  await nav.getByRole("button", { name: "Sair da conta" }).waitFor();
  await nav.getByRole("button", { name: "Fechar menu" }).click();
  await until(async () => (await width()) === 76, "menu recolhido");
  for (const name of ["Hoje", "Tarefas", "Hábitos", "Dinheiro", "Espaços", "Ajustes"]) await nav.getByRole("link", { name, exact: true }).waitFor();
  await a.reload();
  await until(async () => (await width()) === 76, "continua recolhido");
  const left = await a.evaluate(() => document.querySelector("main").getBoundingClientRect().left);
  check(left >= 76 && left < 248, "o conteúdo usa o espaço: " + left);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/base-menu-fechado.png` });
  await nav.getByRole("button", { name: "Abrir menu" }).click();
  await until(async () => (await width()) === 232, "menu aberto de novo");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/base-desktop.png` });
  await nav.getByRole("button", { name: "Sair da conta" }).click();
  await a.waitForURL(`${APP}/entrar`);
  step("menu lateral fecha e abre, é lembrado, e tem o botão de sair");

  // ---------- excluir a conta leva a foto ----------
  use(b);
  await b.goto(`${APP}/perfil`);
  await b.locator('input[type="file"]').setInputFiles({ name: "b.png", mimeType: "image/png", buffer: picture });
  await b.getByText("Foto salva.").waitFor();
  check((await files(B)).length === 1, "foto de B");
  await b.goto(`${APP}/configuracoes/conta`);
  await b.getByText("Excluir minha conta").click();
  await b.getByLabel("Já guardei uma cópia", { exact: false }).check();
  await b.getByLabel("Sua senha, para confirmar").fill(B.password);
  await b.getByRole("button", { name: "Excluir conta para sempre" }).click();
  await b.waitForURL(/\/entrar/);
  check((await files(B)).length === 0, "a foto foi apagada junto");
  step("excluir a conta apaga também a foto");
});
