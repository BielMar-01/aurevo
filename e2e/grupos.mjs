// Bloco H: Grupos. Criar, convidar, escolher o que mostrar, ver os outros, sair e apagar.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";

const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

await run(3166, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Ana Grupo");
  const B = await createUser("Teste Beto Grupo");
  const a = await signedIn(A);
  const b = await signedIn(B);
  await a.emulateMedia({ reducedMotion: "reduce" });
  await b.emulateMedia({ reducedMotion: "reduce" });
  const shot = async (page, name) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }));
  const main = (page) => page.getByRole("main");
  const card = (page, name) => main(page).getByRole("article", { name, exact: true });

  const personalOf = async (user) => (await rows("select id from spaces where owner_id=$1 and kind='personal'", [user.id]))[0].id;
  const habit = async (user, title, data = {}) => {
    const id = randomUUID();
    await rows("insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'habit','private',$4,$5)",
      [id, await personalOf(user), user.id, title, JSON.stringify(data)]);
    return id;
  };
  const markToday = (user, item, amount = 1) =>
    rows("insert into habit_checks (item_id, day, user_id, amount) values ($1,$2,$3,$4)", [item, today(), user.id, amount]);

  // ---------- criar ----------
  await a.goto(`${APP}/espacos`);
  await main(a).getByRole("heading", { name: "Grupos" }).waitFor();
  await a.getByLabel("Nome do novo grupo").fill("a");
  await a.getByRole("button", { name: "Criar grupo" }).click();
  await a.getByRole("alert").getByText("de 2 a 40 letras", { exact: false }).waitFor();
  await a.getByLabel("Nome do novo grupo").fill("Turma da corrida");
  await a.getByRole("button", { name: "Criar grupo" }).click();
  await until(async () => /\/espacos\/grupos\/[0-9a-f-]{36}$/.test(a.url()), "foi para o grupo: " + a.url());
  const groupId = a.url().split("/").pop();
  await main(a).getByRole("heading", { level: 1, name: "Turma da corrida" }).waitFor();
  await card(a, "Teste Ana Grupo").getByText("Ainda não compartilha nada.").waitFor();
  check((await rows("select count(*)::int n from group_habits where space_id=$1", [groupId]))[0].n === 0, "nada nasce compartilhado");
  await shot(a, "grupo-vazio");
  step("criar o grupo leva a ele, com nome validado e nada compartilhado");

  // ---------- escolher o que mostrar ----------
  const run1 = await habit(A, "Correr 3x", { times_per_week: 3 });
  const book = await habit(A, "Ler 12 livros", { tracker: { target: 12, unit: "livros", start: `${today().slice(0, 4)}-01-01`, end: `${today().slice(0, 4)}-12-31`, mode: "each" } });
  await habit(A, "Terapia (só meu)");
  await markToday(A, run1);
  await markToday(A, book, 5);
  await a.reload();
  const panel = main(a).getByRole("region", { name: "O que você mostra ao grupo" });
  await panel.getByLabel("Correr 3x").check();
  await panel.getByLabel("Ler 12 livros").check();
  await until(async () => (await rows("select count(*)::int n from group_habits where space_id=$1", [groupId]))[0].n === 2, "dois hábitos escolhidos");
  await a.reload();
  const mine = card(a, "Teste Ana Grupo");
  await mine.getByText("Correr 3x").waitFor();
  await mine.getByText("5 de 12 livros", { exact: false }).waitFor();
  check((await mine.getByText("Terapia").count()) === 0, "o hábito não escolhido não aparece");
  check((await mine.getByRole("progressbar").getAttribute("aria-valuenow")) === "42", "progresso da meta");
  await panel.getByLabel("Meus treinos").check();
  await until(async () => (await rows("select count(*)::int n from space_shares where space_id=$1 and user_id=$2 and key='workouts' and enabled", [groupId, A.id]))[0].n === 1, "treinos ligados");
  await a.reload();
  await card(a, "Teste Ana Grupo").getByText("Nenhum treino na semana").waitFor();
  step("só os hábitos marcados aparecem, com sequência e meta; treinos ligam à parte");

  // ---------- treino: só dia, tempo e séries ----------
  const exercises = JSON.stringify([{ id: randomUUID(), exercise: "supino", name: "Supino ultra secreto", muscle: "chest", rest_s: 60,
    sets: [{ reps: 8, load_g: 91500 }, { reps: 8, load_g: 92500 }, { reps: 6, load_g: 93500 }] }]);
  const start = new Date().toISOString();
  await rows("insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises) values ($1,$2,'Ficha particular dela',$3,$3,3000,$4)",
    [randomUUID(), A.id, start, exercises]);
  await a.reload();
  await card(a, "Teste Ana Grupo").getByText("1 treino · 50 min · 3 séries").waitFor();
  const text = await card(a, "Teste Ana Grupo").innerText();
  for (const secret of ["Supino", "ultra secreto", "Ficha particular", "91", "kg", "repetições"]) {
    check(!text.includes(secret), "não vaza: " + secret);
  }
  await shot(a, "grupo-com-dados");
  step("o treino aparece como dia, tempo e séries, sem carga, exercício ou ficha");

  // ---------- convite ----------
  await main(a).getByRole("button", { name: "Gerar convite" }).click();
  const codeEl = a.locator("[data-invite=member]");
  await codeEl.waitFor();
  const code = (await codeEl.innerText()).trim();
  check(/^AUR-[A-Z0-9]{8}$/.test(code), "código: " + code);
  const wa = await main(a).getByRole("link", { name: "Enviar pelo WhatsApp" }).getAttribute("href");
  check(wa.startsWith("https://wa.me/?text=") && decodeURIComponent(wa).includes(`/convite/${code}`), "link do WhatsApp com o convite");
  check(!decodeURIComponent(wa).includes(A.email), "o WhatsApp não leva dado pessoal");
  await b.goto(`${APP}/convite/${code}`);
  await b.getByRole("heading", { name: /convidou você para um grupo/ }).waitFor();
  check((await b.getByText("Você entra sem mostrar nada", { exact: false }).count()) === 1, "promessa de privacidade no convite");
  await b.getByRole("button", { name: "Entrar no grupo" }).click();
  await until(async () => new URL(b.url()).pathname === "/espacos", "voltou a Espaços");
  await main(b).getByRole("link", { name: /Turma da corrida/ }).click();
  await main(b).getByRole("heading", { level: 1, name: "Turma da corrida" }).waitFor();
  step("o convite leva a pessoa ao grupo; quem entra não mostra nada");

  // ---------- o que cada um vê ----------
  await card(b, "Teste Ana Grupo").getByText("Correr 3x").waitFor();
  await card(b, "Teste Beto Grupo").getByText("Ainda não compartilha nada.").waitFor();
  check((await card(b, "Teste Ana Grupo").getByText("1 treino · 50 min · 3 séries").count()) === 1, "Beto vê o resumo do treino dela");
  check((await main(b).getByRole("button", { name: "Gerar convite" }).count()) === 0, "membro não convida");
  check((await main(b).getByRole("button", { name: "Apagar grupo" }).count()) === 0, "membro não apaga");
  check((await main(b).getByLabel("Nome do grupo").count()) === 0, "membro não renomeia");
  const bText = await main(b).innerText();
  check(!bText.includes("Terapia") && !bText.includes("Supino"), "Beto não vê o que Ana não escolheu");
  // Ele vê só a própria lista de hábitos para escolher.
  await habit(B, "Meditar");
  await b.reload();
  await main(b).getByRole("region", { name: "O que você mostra ao grupo" }).getByLabel("Meditar").check();
  await until(async () => (await rows("select count(*)::int n from group_habits where user_id=$1", [B.id]))[0].n === 1, "Beto escolheu um hábito");
  await a.reload();
  await card(a, "Teste Beto Grupo").getByText("Meditar").waitFor();
  check((await main(b).getByLabel("Terapia (só meu)").count()) === 0, "a lista de hábitos para escolher é só dele");
  await b.setViewportSize({ width: 360, height: 780 });
  check((await b.evaluate(() => document.documentElement.scrollWidth)) <= 360, "cabe em 360 px");
  await shot(b, "grupo-membro");
  await b.setViewportSize({ width: 390, height: 844 });
  step("cada pessoa vê só o que os outros escolheram; membro não tem poderes de Dono");

  // ---------- Dono remove ----------
  await a.getByRole("button", { name: /Detalhes de Teste Beto Grupo/ }).click();
  await a.getByRole("dialog").getByRole("button", { name: "Remover Teste Beto Grupo" }).click();
  await until(async () => (await rows("select count(*)::int n from space_members where space_id=$1 and user_id=$2 and left_at is null", [groupId, B.id]))[0].n === 0, "removido");
  check((await rows("select count(*)::int n from group_habits where user_id=$1", [B.id]))[0].n === 0, "as escolhas dele saíram junto");
  await b.goto(`${APP}/espacos/grupos/${groupId}`);
  await until(async () => (await b.getByText(/não foi encontrada|404|not found/i).count()) > 0, "o grupo some para quem foi removido");
  await b.goto(`${APP}/espacos`);
  check((await b.getByRole("link", { name: /Turma da corrida/ }).count()) === 0, "some da lista dele");
  step("o Dono remove, e a pessoa perde o acesso e leva as escolhas embora");

  // ---------- voltar, sair e apagar ----------
  await a.reload();
  await main(a).getByRole("button", { name: "Gerar convite" }).click();
  await a.locator("[data-invite=member]").waitFor();
  const again = (await a.locator("[data-invite=member]").innerText()).trim();
  await b.goto(`${APP}/convite/${again}`);
  await b.getByRole("button", { name: "Entrar no grupo" }).click();
  await until(async () => new URL(b.url()).pathname === "/espacos", "voltou");
  await b.goto(`${APP}/espacos/grupos/${groupId}`);
  await card(b, "Teste Beto Grupo").getByText("Ainda não compartilha nada.").waitFor();
  await b.getByRole("button", { name: "Sair do grupo" }).click();
  await until(async () => new URL(b.url()).pathname === "/espacos", "saiu para Espaços");
  check((await rows("select count(*)::int n from space_members where space_id=$1 and user_id=$2 and left_at is null", [groupId, B.id]))[0].n === 0, "saiu");
  await a.reload();
  await a.getByLabel("Nome do grupo").fill("Turma 2027");
  await a.getByRole("button", { name: "Renomear" }).click();
  await until(async () => (await rows("select name from spaces where id=$1", [groupId]))[0].name === "Turma 2027", "renomeado");
  await a.getByRole("button", { name: "Apagar grupo" }).click();
  await until(async () => new URL(a.url()).pathname === "/espacos", "voltou a Espaços");
  check((await rows("select count(*)::int n from spaces where id=$1", [groupId]))[0].n === 0, "apagado");
  check((await rows("select count(*)::int n from group_habits where user_id=$1", [A.id]))[0].n === 0, "escolhas apagadas junto");
  step("voltar com convite novo começa do zero; sair, renomear e apagar funcionam");

  // ---------- convite inválido ----------
  await b.goto(`${APP}/convite/${code}`);
  await b.getByText("não vale mais", { exact: false }).waitFor();
  step("convite usado não vale mais");
});
