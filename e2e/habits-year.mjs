// Bloco 2: visão do ano, anotações, etapas, resumo, metas encerradas, galeria e fotos.
import { check, run, section, SHOTS, step, until } from "./harness.mjs";
import { closeModal, dialogsLeft, habitModal, itemModal, openModal, taskModal } from "./modals.mjs";

const day = (offset) => new Date(Date.now() - 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const br = (d) => d.split("-").reverse().join("/");

await run(3143, async ({ APP, db, rows, createUser, device, submitLogin, signedIn, state }) => {
  const A = await createUser("Teste Ano A");
  const B = await createUser("Teste Ano B");
  const C = await createUser("Teste Ano C");
  const use = (page) => (state.current = page);
  const one = async (title) => (await rows(
    "select id, data, owner_id from items where title=$1 and owner_id in ($2,$3) and deleted_at is null order by created_at desc", [title, A.id, B.id]))[0];
  const files = async (user) => rows("select name from storage.objects where bucket_id='habit-photos' and name like $1", [`${user.id}/%`]);
  const visibleTo = async (viewer, name) => {
    await db.query("begin");
    try {
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: viewer.id, role: "authenticated" })]);
      await db.query("set local role authenticated");
      return (await db.query("select 1 from storage.objects where bucket_id='habit-photos' and name=$1", [name])).rowCount;
    } finally {
      await db.query("rollback");
    }
  };

  const a = await signedIn(A);
  await a.goto(`${APP}/espacos`);
  await a.getByRole("button", { name: "Criar espaço do Casal" }).click();
  await a.getByRole("button", { name: "Gerar convite" }).click();
  await a.getByRole("button", { name: "Cancelar convite" }).waitFor();
  const code = (await a.locator('p[data-invite="member"]').innerText()).trim();
  const b = await device();
  await b.goto(`${APP}/convite/${code}`);
  await b.waitForURL(`${APP}/entrar`);
  await submitLogin(b, B);
  await b.waitForURL(`${APP}/convite/${code}`);
  await b.getByRole("button", { name: "Entrar no Casal" }).click();
  await b.waitForURL(`${APP}/espacos`);
  use(a);
  await a.goto(`${APP}/habitos`);

  const card = (page, title) => page.getByRole("article", { name: title });
  const form = (page) => page.getByRole("dialog", { name: "Novo hábito ou meta" });
  const openCreator = (page) => habitModal(page);
  const sheet = (page) => page.getByRole("dialog");
  const createGoal = async (title, start, end, target, art) => {
    await openCreator(a);
    await (await habitModal(a)).getByLabel("Nome do hábito").fill(title);
    await form(a).getByLabel("Como acompanhar").selectOption({ label: "Meta com quantidade e prazo" });
    await form(a).getByLabel("Meta (quantidade)").fill(String(target));
    await form(a).getByLabel("O que você conta (opcional)").fill("capítulos");
    await form(a).getByLabel("Começa em").fill(start);
    await form(a).getByLabel("Termina em").fill(end);
    if (art) {
      await form(a).getByText("Imagem: automática").click();
      await form(a).getByRole("radiogroup", { name: "Imagem" }).getByText(art, { exact: true }).click();
    }
    await form(a).getByRole("button", { name: "Adicionar" }).click();
    // O modal fecha depois de gravar no aparelho; a próxima inclusão só começa com ele fechado.
    await dialogsLeft(a, 0);
  };

  // ---------- galeria ----------
  await createGoal("Ler 1 capítulo", day(-29), day(335), 156);
  await createGoal("Projeto pessoal", day(0), day(30), 10, "Música");
  await card(a, "Ler 1 capítulo").locator('svg[data-art="book"]').waitFor();
  await card(a, "Projeto pessoal").locator('svg[data-art="music"]').waitFor();
  await until(async () => (await one("Projeto pessoal"))?.data.image === "art:music", "ilustração gravada");
  check((await one("Ler 1 capítulo")).data.image === undefined, "automática não grava");
  await a.getByRole("button", { name: "Editar hábito: Projeto pessoal" }).click();
  const editing = sheet(a);
  await editing.getByText("Trocar imagem").click();
  await editing.getByRole("radiogroup", { name: "Imagem" }).getByText("Plantas", { exact: true }).click();
  await card(a, "Projeto pessoal").locator('svg[data-art="plant"]').first().waitFor();
  await until(async () => (await one("Projeto pessoal")).data.image === "art:plant", "trocada");
  // Salvar o nome não apaga a imagem.
  const panel = editing.locator("form").filter({ has: a.getByLabel("Nome", { exact: true }) });
  await panel.getByLabel("Nome", { exact: true }).fill("Projeto da horta");
  await panel.getByRole("button", { name: "Salvar" }).click();
  await until(async () => (await one("Projeto da horta"))?.data.image === "art:plant", "imagem continua depois de editar");
  step("galeria: sugere pelo nome, deixa escolher e trocar, e editar não apaga");

  // ---------- anotações ----------
  const book = card(a, "Ler 1 capítulo");
  await book.getByRole("button", { name: "Anotar hoje: Ler 1 capítulo" }).click();
  await sheet(a).getByLabel(`Quanto em ${br(day(0))}`).fill("2");
  await sheet(a).getByLabel("Anotação (opcional, só você vê)").fill("Dom Casmurro, capítulo 2");
  await sheet(a).getByRole("button", { name: "Salvar dia" }).click();
  await sheet(a).waitFor({ state: "detached" });
  await book.getByText("Anotação de hoje: Dom Casmurro, capítulo 2").waitFor();
  await book.getByRole("button", { name: "Somar 1 hoje: Ler 1 capítulo" }).click();
  await book.getByText("Hoje: 3").waitFor();
  await book.getByText("Anotação de hoje: Dom Casmurro, capítulo 2").waitFor();
  const noteRows = () => rows("select n.note, h.amount from habit_notes n join habit_checks h using (item_id, day, user_id) where n.user_id=$1", [A.id]);
  await until(async () => (await noteRows())[0]?.amount === 3, "anotação e quantidade gravadas");
  use(b);
  await b.goto(`${APP}/habitos`);
  await card(b, "Ler 1 capítulo").getByText("Teste Ano A: 3 de 156").waitFor();
  check((await b.getByText("Dom Casmurro").count()) === 0, "a outra pessoa não vê a anotação");
  const api = await (await b.request.get(`${APP}/api/today`)).text();
  check(!api.includes("Dom Casmurro"), "nem pela API");
  await card(b, "Ler 1 capítulo").getByRole("link", { name: "Ver o ano: Ler 1 capítulo" }).click();
  await b.getByText("Nenhuma ainda. Ao registrar um dia").waitFor();
  step("anotação no registro, preservada ao somar, e só de quem escreveu");

  // ---------- visão do ano ----------
  use(a);
  const past = day(-10);
  await db.query("insert into habit_checks (item_id, day, user_id, amount) values ($1,$2,$3,12)", [(await one("Ler 1 capítulo")).id, past, A.id]);
  await a.reload();
  await book.getByRole("link", { name: "Ver o ano: Ler 1 capítulo" }).click();
  await a.getByRole("heading", { name: "Ler 1 capítulo", level: 2 }).waitFor();
  check(a.url().includes("#meta-"), "endereço próprio");
  await a.getByText(/Nesse passo, (você termina em|você chega a)/).waitFor();
  await a.getByRole("img", { name: /Gráfico: feito até agora 15 de 156/ }).waitFor();
  const marked = await a.locator("[data-marked]").count();
  const expectedMarked = [past, day(0)].filter((d) => d.slice(0, 4) === day(0).slice(0, 4)).length;
  check(marked === expectedMarked, `dias no calendário do ano: ${marked}`);
  const stages = a.getByRole("list", { name: "Etapas por mês" }).getByRole("listitem");
  check((await stages.count()) >= 12, "uma etapa por mês: " + (await stages.count()));
  await stages.filter({ hasText: "até agora" }).getByText(/Etapa do mês inteiro: \d+/).waitFor();
  await a.getByRole("list", { name: "Anotações" }).getByText("Dom Casmurro, capítulo 2").waitFor();
  await a.getByRole("button", { name: "Registrar hoje" }).click();
  check((await a.getByLabel("Anotação (opcional, só você vê)").inputValue()) === "Dom Casmurro, capítulo 2", "traz a anotação do dia");
  await a.getByLabel("Anotação (opcional, só você vê)").fill("Dom Casmurro, capítulo 3");
  await a.getByRole("button", { name: "Salvar dia" }).click();
  await a.getByRole("list", { name: "Anotações" }).getByText("Dom Casmurro, capítulo 3").waitFor();
  // 2026 só tem os meses da meta.
  const goalData = (await one("Ler 1 capítulo")).data.tracker;
  const thisYear = day(0).slice(0, 4);
  const firstMonth = goalData.start.startsWith(thisYear) ? Number(goalData.start.slice(5, 7)) : 1;
  const lastMonth = goalData.end.startsWith(thisYear) ? Number(goalData.end.slice(5, 7)) : 12;
  const monthTiles = await a.getByRole("img", { name: /dias? marcados?$/ }).count();
  check(monthTiles === lastMonth - firstMonth + 1, `só os meses da meta: ${monthTiles}, esperava ${lastMonth - firstMonth + 1}`);
  if (SHOTS) { await a.waitForTimeout(400); await a.setViewportSize({ width: 390, height: 2300 }); await a.screenshot({ path: `${SHOTS}/ano.png` }); await a.setViewportSize({ width: 390, height: 844 }); }
  await a.getByRole("link", { name: "Voltar para Hábitos" }).click();
  await book.waitFor();
  await book.getByRole("link", { name: "Ver o ano: Ler 1 capítulo" }).click();
  await a.getByRole("heading", { name: "Ler 1 capítulo", level: 2 }).waitFor();
  await a.goBack();
  await book.waitFor();
  step("visão do ano: previsão, gráfico, calendário, etapas por mês e anotações; voltar funciona");

  // ---------- sem rede ----------
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/habitos"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await book.getByRole("link", { name: "Ver o ano: Ler 1 capítulo" }).click();
  await a.getByRole("button", { name: "Registrar hoje" }).click();
  await a.getByLabel("Anotação (opcional, só você vê)").fill("Escrita sem internet");
  await a.getByRole("button", { name: "Salvar dia" }).click();
  await a.getByRole("list", { name: "Anotações" }).getByText("Escrita sem internet").waitFor();
  check((await noteRows())[0].note === "Dom Casmurro, capítulo 3", "ainda não enviada");
  await a.context().setOffline(false);
  await until(async () => (await noteRows())[0]?.note === "Escrita sem internet", "enviada ao reconectar");
  await a.getByRole("link", { name: "Voltar para Hábitos" }).click();
  step("a visão do ano abre e anota sem internet");

  // ---------- encerradas e repetir ----------
  await createGoal("Meta antiga", day(-40), day(-10), 20);
  await createGoal("Meta batida", day(-5), day(20), 3);
  const batida = card(a, "Meta batida");
  await batida.waitFor();
  for (let i = 0; i < 3; i++) await batida.getByRole("button", { name: "Somar 1 hoje: Meta batida" }).click();
  await batida.getByText("Meta cumprida. Parabéns!").waitFor();
  const closed = a.locator("details").filter({ has: a.locator("summary", { hasText: "Concluídas e encerradas" }) });
  await closed.locator("summary", { hasText: "Concluídas e encerradas (1)" }).click();
  await closed.getByText("Meta antiga").waitFor();
  check((await card(a, "Meta antiga").count()) === 0, "encerrada sai da frente");
  // No dia seguinte à conquista, a cumprida vai para a área separada.
  await until(async () => (await rows("select coalesce(sum(amount),0)::int n from habit_checks where item_id=$1", [(await one("Meta batida")).id]))[0].n === 3, "marcações enviadas");
  await db.query("update habit_checks set day=$2 where item_id=$1", [(await one("Meta batida")).id, day(-1)]);
  await a.reload();
  await a.locator("summary", { hasText: "Concluídas e encerradas (2)" }).click();
  await closed.getByText("Cumprida").waitFor();
  await closed.getByRole("button", { name: "Repetir: Meta antiga" }).click();
  await until(async () => (await rows("select 1 from items where title='Meta antiga' and owner_id=$1 and deleted_at is null", [A.id])).length === 2, "nova meta");
  const copies = await rows("select data from items where title='Meta antiga' and owner_id=$1 order by created_at", [A.id]);
  check(copies[1].data.tracker.target === 20 && copies[1].data.tracker.start.slice(0, 4) === String(Number(copies[0].data.tracker.start.slice(0, 4)) + 1), JSON.stringify(copies[1].data.tracker));
  await closed.getByRole("button", { name: "Repetir: Meta antiga" }).waitFor({ state: "detached" });
  await closed.getByRole("link", { name: "Ver o ano: Meta antiga" }).click();
  await a.getByText("O ano de", { exact: false }).waitFor();
  await a.getByRole("link", { name: "Voltar para Hábitos" }).click();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/habitos-bloco2.png`, fullPage: true });
  step("concluídas e encerradas ficam à parte, com o ano de cada uma e repetir no ano seguinte");

  const review = a.locator("details").filter({ has: a.locator("summary", { hasText: "Resumo do ano" }) });
  await review.locator("summary").click();
  await review.getByRole("listitem").filter({ hasText: "Ler 1 capítulo" }).getByText(/Maior sequência: \d+ dia/).waitFor();
  step("resumo do ano por hábito");

  // ---------- foto do hábito ----------
  const picture = Buffer.from((await a.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 900; canvas.height = 1200;
    const g = canvas.getContext("2d");
    g.fillStyle = "#1f6a6e"; g.fillRect(0, 0, 900, 1200);
    return canvas.toDataURL("image/png");
  })).split(",")[1], "base64");
  await a.getByRole("button", { name: "Editar hábito: Ler 1 capítulo" }).click();
  await sheet(a).getByText("Trocar imagem").click();
  await sheet(a).locator('input[type="file"]').setInputFiles({ name: "capa.png", mimeType: "image/png", buffer: picture });
  await sheet(a).getByText("Foto salva.").waitFor({ timeout: 30_000 });
  const bookId = (await one("Ler 1 capítulo")).id;
  await until(async () => (await one("Ler 1 capítulo")).data.image?.startsWith("photo:"), "foto no hábito");
  const [stored] = await files(A);
  check(stored && stored.name.startsWith(`${A.id}/${bookId}/`), "pasta do item");
  await until(async () => book.locator("img[data-photo]").first().evaluate((i) => i.naturalWidth === 512), "foto na tela em 512 px");
  use(b);
  await b.goto(`${APP}/habitos`);
  await until(async () => card(b, "Ler 1 capítulo").locator("img[data-photo]").evaluate((i) => i.naturalWidth === 512), "quem compartilha vê a foto");
  const photoUrl = `${APP}/api/habits/photo?id=${bookId}`;
  check((await b.request.get(photoUrl)).status() === 200, "par: 200");
  const c = await signedIn(C);
  check((await c.request.get(photoUrl)).status() === 404, "de fora: 404");
  check((await fetch(photoUrl)).status === 401, "sem sessão: 401");
  check((await visibleTo(B, stored.name)) === 1 && (await visibleTo(C, stored.name)) === 0, "regra do armazenamento");
  const send = (page, headers, body) => page.request.post(photoUrl, { data: body, headers });
  check((await send(b, { "content-type": "image/jpeg", origin: APP }, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500)]))).status() === 404, "o par não troca a foto");
  check((await send(a, { "content-type": "image/jpeg", origin: "https://outro.example" }, picture)).status() === 403, "outra origem");
  check((await send(a, { "content-type": "image/jpeg", origin: APP }, picture)).status() === 400, "PNG recusado");
  await b.getByRole("button", { name: "Editar hábito: Ler 1 capítulo" }).click();
  await sheet(b).getByText("A foto é de quem criou o hábito.").waitFor();
  await closeModal(b);
  step("foto do hábito: reduzida, vista por quem compartilha, fechada para os demais");

  // Voltar para "Só você" tira o acesso do par à foto.
  use(a);
  await sheet(a).getByRole("combobox", { name: /Quem vê/ }).count().then(async (n) => {
    if (n) await sheet(a).getByRole("combobox", { name: /Quem vê/ }).selectOption("");
    else await sheet(a).getByRole("button", { name: "Deixar só para você: Ler 1 capítulo" }).click();
  });
  await until(async () => (await rows("select visibility from items where id=$1", [bookId]))[0].visibility === "private", "privado");
  check((await visibleTo(B, stored.name)) === 0, "o par perde o acesso");
  check((await b.request.get(photoUrl)).status() === 404, "pela API também");
  step("deixar o hábito só para você tira o acesso à foto");

  await sheet(a).getByRole("radiogroup", { name: "Imagem" }).getByText("Livro", { exact: true }).click();
  await until(async () => (await one("Ler 1 capítulo")).data.image === "art:book", "voltou para ilustração");
  await until(async () => (await files(A)).length === 0, "arquivo apagado ao trocar");
  step("trocar a foto por uma ilustração apaga o arquivo");

  // ---------- excluir a conta ----------
  await sheet(a).locator('input[type="file"]').setInputFiles({ name: "capa.png", mimeType: "image/png", buffer: picture });
  await sheet(a).getByText("Foto salva.").waitFor({ timeout: 30_000 });
  check((await files(A)).length === 1, "foto de novo");
  await closeModal(a);
  await a.goto(`${APP}/configuracoes/conta`);
  await a.getByText("Excluir minha conta").click();
  await a.getByLabel("Já guardei uma cópia", { exact: false }).check();
  await a.getByLabel("Sua senha, para confirmar").fill(A.password);
  await a.getByRole("button", { name: "Excluir conta para sempre" }).click();
  await a.waitForURL(/\/entrar/);
  check((await files(A)).length === 0, "fotos apagadas com a conta");
  step("excluir a conta apaga as fotos dos hábitos");
});
