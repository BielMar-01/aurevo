// Treinos, quarta entrega: evolução, recordes, histórico, hábito ligado, resumo e animações.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { closeModal, dialogsLeft, openRow } from "./modals.mjs";

await run(3156, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Evolução A");
  const B = await createUser("Teste Evolução B");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");
  const dialog = () => a.getByRole("dialog").last();
  const shot = async (name, full = true) => SHOTS && (await a.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }));
  const EVO = `${APP}/treinos/evolucao`;
  const logs = () => rows("select * from workout_logs where owner_id=$1 order by started_at", [A.id]);

  // ---------- vazio ----------
  await a.goto(`${APP}/treinos/treinar`);
  const tabs = main.getByRole("navigation", { name: "Partes de Treinos" });
  await tabs.getByRole("link", { name: "Evolução" }).click();
  await a.waitForURL(EVO);
  await main.getByText("Nenhum treino guardado ainda.", { exact: false }).waitFor();
  await main.getByRole("link", { name: "Crie um hábito" }).waitFor();
  await a.setViewportSize({ width: 360, height: 780 });
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "quatro abas cabem em 360 px");
  await a.setViewportSize({ width: 390, height: 844 });
  step("a aba Evolução existe e, sem treinos, explica o que vai aparecer");

  // ---------- treinos para olhar ----------
  const entry = (exercise, name, muscle, sets) => ({ id: randomUUID(), exercise, name, muscle, rest_s: 60, sets });
  const strength = (daysAgo, ex) => rows(
    "insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises) values ($1,$2,'Treino A',now() - $3::int * interval '1 day',now() - $3::int * interval '1 day' + interval '40 minutes',2400,$4)",
    [randomUUID(), A.id, daysAgo, JSON.stringify(ex)]);
  const timed = (daysAgo, timer, seconds = 1800) => rows(
    "insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises, timer) values ($1,$2,'Tempo',now() - $3::int * interval '1 day',now() - $3::int * interval '1 day' + interval '30 minutes',$4,'[]',$5)",
    [randomUUID(), A.id, daysAgo, seconds, JSON.stringify(timer)]);
  const bench = (...sets) => entry("supino-reto", "Supino reto com barra", "chest", sets);
  await strength(0, [bench({ reps: 8, load_g: 40000 }, { reps: 6, load_g: 40000 }), entry("flexao", "Flexão de braço", "chest", [{ reps: 20 }, { reps: 25 }]), entry("prancha", "Prancha", "core", [{ seconds: 60 }])]);
  await strength(15, [bench({ reps: 10, load_g: 35000 })]);
  await strength(30, [bench({ reps: 10, load_g: 30000 })]);
  await strength(45, [bench({ reps: 12, load_g: 25000 })]);
  await timed(10, { config: { kind: "continuous" }, result: { completed: true, work_s: 1800, rounds: 0, distance_m: 5000 } });
  await timed(12, { config: { kind: "sprints", warmup_s: 0, distance_m: 400, rest_s: 60, rounds: 2, cooldown_s: 0 }, result: { completed: true, work_s: 190, rounds: 2, splits: [95, 92] } }, 300);
  await timed(20, { config: { kind: "amrap", prepare_s: 0, total_s: 720, note: "Cindy" }, result: { completed: true, work_s: 720, rounds: 11 } }, 720);
  await timed(21, { config: { kind: "fortime", prepare_s: 0, note: "Fran" }, result: { completed: true, work_s: 350, rounds: 0 } }, 350);
  await a.reload();

  // ---------- gráfico semanal ----------
  const chart = main.getByRole("group", { name: /^Treinos por semana/ });
  await chart.waitFor();
  check((await chart.getByRole("button").count()) === 12, "12 semanas");
  await main.getByText("1 treino, 40 min", { exact: false }).waitFor();
  await main.getByText("Desde o começo, 8.", { exact: false }).waitFor();
  const last = chart.getByRole("button").last();
  check((await last.getAttribute("aria-pressed")) === "true", "a semana atual vem selecionada");
  check(/: 1 treino$/.test((await last.getAttribute("aria-label")) ?? ""), "valor da semana atual");
  await chart.getByRole("button").nth(8).click();
  check((await chart.getByRole("button").nth(8).getAttribute("aria-pressed")) === "true", "tocar seleciona");
  await main.getByRole("button", { name: "Tempo", exact: true }).click();
  await main.getByRole("group", { name: /^Tempo por semana/ }).waitFor();
  await main.getByRole("button", { name: "Volume", exact: true }).click();
  await main.getByText("Volume é a soma de repetições vezes carga", { exact: false }).waitFor();
  await main.getByRole("button", { name: "Treinos", exact: true }).click();
  await main.getByText("Ver em tabela").first().click();
  check((await main.locator("table").first().locator("tbody tr").count()) === 12, "tabela com as 12 semanas");
  await shot("evolucao-semanas");
  step("o gráfico por semana mostra 12 semanas, troca de medida, responde ao toque e tem tabela");

  // ---------- recordes ----------
  const asked = a.questions.length;
  const records = main.getByRole("list", { name: "Recordes por exercício" });
  await records.getByText("Maior carga: 40 kg × 8", { exact: false }).waitFor();
  await records.getByText("Mais repetições: 25 rep.", { exact: false }).waitFor();
  await records.getByText("Mais tempo: 1 min", { exact: false }).waitFor();
  const details = await openRow(main, a, "Supino reto com barra");
  await details.getByText("Maior carga em cada treino").waitFor();
  check((await details.getByRole("group", { name: /^Maior carga de Supino reto com barra em cada treino/ }).getByRole("button").count()) === 4, "quatro treinos no gráfico");
  await details.getByText("10 rep. com 35 kg").waitFor();
  await shot("evolucao-exercicio", false);
  await closeModal(a);
  check(a.questions.length === asked, "olhar o gráfico não pergunta se descarta");
  const times = main.getByRole("list", { name: "Recordes por tempo" });
  for (const [label, value] of [["Maior distância contínua", "5 km"], ["Melhor ritmo (1 km ou mais)", "6:00/km"], ["Tiro de 400 m", "01:32"], ["AMRAP de 12:00: Cindy", "11 rodadas"], ["Por tempo: Fran", "05:50"]]) {
    await times.getByRole("listitem").filter({ hasText: label }).getByText(value, { exact: true }).waitFor();
  }
  step("os recordes por exercício e por tempo vêm do que foi feito, e cada exercício mostra a sua evolução");

  // ---------- histórico ----------
  const history = main.getByRole("heading", { name: "Histórico" }).locator("..");
  const months = history.locator("details");
  check((await months.count()) >= 2, "agrupado por mês");
  check((await months.first().getAttribute("open")) !== null, "o mês mais recente já vem aberto");
  const total = (await logs()).length;
  // Os meses mais antigos vêm fechados.
  for (let i = 1; i < (await months.count()); i++) {
    if ((await months.nth(i).getAttribute("open")) === null) await months.nth(i).locator("summary").click();
  }
  const row = await openRow(main, a, "Tempo");
  await row.getByText("Resultado").waitFor();
  await closeModal(a);
  await months.first().getByRole("button", { name: /^Detalhes de Treino A/ }).first().click();
  await dialog().getByRole("button", { name: /^Excluir o treino Treino A/ }).click();
  await until(async () => (await logs()).length === total - 1, "excluído no servidor");
  step("o histórico é por mês, mostra os detalhes e deixa excluir um treino");

  // ---------- hábito ligado ----------
  const habit = randomUUID();
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  await rows("insert into items (id, space_id, owner_id, kind, visibility, title) values ($1,$2,$3,'habit','private','Treinar')", [habit, personal, A.id]);
  await a.reload();
  await main.getByText("Nenhum hábito é marcado", { exact: false }).waitFor();
  await main.getByRole("button", { name: "Escolher um hábito" }).click();
  await dialog().getByLabel("Marcar ao guardar um treino").selectOption({ label: "Treinar" });
  await dialog().getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(a, 0);
  await until(async () => (await rows("select workout_habit_id from profiles where id=$1", [A.id]))[0].workout_habit_id === habit, "ligado");
  await main.getByText("Guardar um treino marca", { exact: false }).waitFor();

  // Termina um treino sem internet: o hábito aparece marcado já no aparelho, e no banco quando subir.
  await a.goto(`${APP}/treinos/treinar`);
  await main.getByRole("button", { name: "Intervalado", exact: true }).waitFor();
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/treinos/treinar"))), "tela guardada");
  const stored = () => a.evaluate(() => new Promise((resolve) => {
    const request = indexedDB.open("aurevo", 1);
    request.onsuccess = () => {
      const read = request.result.transaction("state").objectStore("state").get("today");
      read.onsuccess = () => {
        resolve(read.result?.data);
        request.result.close();
      };
    };
  }));
  const marked = async () => (await stored())?.habits?.map((h) => h.days.length);
  // A escolha do hábito chega ao aparelho na sincronização.
  await until(async () => (await stored())?.workouts?.habitId === habit, "o aparelho soube do hábito");
  await a.context().setOffline(true);
  await main.getByRole("button", { name: "Intervalado", exact: true }).click();
  await dialog().getByLabel("Esforço: minutos", { exact: true }).fill("0");
  await dialog().getByLabel("Esforço: segundos", { exact: true }).fill("2");
  await dialog().getByLabel("Quantas rodadas", { exact: true }).fill("1");
  await dialog().getByLabel("Preparo antes de começar, em segundos", { exact: true }).fill("0");
  await dialog().getByRole("button", { name: "Começar" }).click();
  await dialogsLeft(a, 0);
  await main.getByRole("heading", { name: "Fim!" }).waitFor({ timeout: 15_000 });
  await main.getByRole("button", { name: "Guardar treino" }).click();
  await main.getByRole("heading", { name: "Treino guardado" }).waitFor();
  // Sem internet, quem vê o hábito marcado é a tela de Hoje, que lê do aparelho.
  await a.goto(`${APP}/hoje`);
  await a.getByRole("button", { name: "Desmarcar hoje: Treinar" }).waitFor();
  check((await rows("select 1 from habit_checks where item_id=$1", [habit])).length === 0, "ainda não subiu");
  await a.context().setOffline(false);
  await until(async () => (await rows("select 1 from habit_checks where item_id=$1 and user_id=$2 and day=(now() at time zone 'America/Sao_Paulo')::date", [habit, A.id])).length === 1, "o banco marcou o hábito");
  step("guardar um treino marca o hábito escolhido, na hora no aparelho e no banco ao subir");

  // ---------- resumo da semana ----------
  await a.goto(`${APP}/resumo`);
  await main.getByRole("link", { name: /Treinos.*em 7 dias/ }).waitFor();
  await shot("evolucao-resumo", false);
  step("o resumo da semana conta os treinos");

  // ---------- animações ----------
  await a.goto(`${APP}/treinos/exercicios`);
  const NAMES = ["Agachamento com barra", "Flexão de braço", "Kettlebell swing", "Corrida", "Supino reto com barra", "Puxada frontal", "Remada curvada com barra", "Desenvolvimento com halteres", "Elevação lateral", "Rosca direta com barra", "Tríceps na polia", "Levantamento terra", "Afundo", "Elevação pélvica", "Abdominal curto", "Prancha"];
  for (const name of NAMES) {
    await main.getByLabel("Buscar exercício").fill(name);
    const open = await openRow(main, a, name);
    const drawing = open.getByRole("img", { name: `Animação: ${name}` });
    await drawing.waitFor();
    // Com "menos movimento" a figura começa parada.
    await open.getByRole("button", { name: "Tocar" }).click();
    const before = await drawing.innerHTML();
    await until(async () => (await drawing.innerHTML()) !== before, "em movimento: " + name);
    await closeModal(a);
  }
  await main.getByLabel("Buscar exercício").fill("");
  check((await main.getByText("com animação").count()) === 16, "16 exercícios avisam que têm animação: " + (await main.getByText("com animação").count()));
  await main.getByLabel("Buscar exercício").fill("leg press");
  const noAnim = await openRow(main, a, "Leg press");
  check((await noAnim.getByRole("img").count()) === 0, "sem animação, sem figura");
  await closeModal(a);
  step("os 16 exercícios com desenho animam, e os outros continuam sem figura");

  // ---------- privacidade ----------
  const b = await signedIn(B);
  await b.goto(EVO);
  await b.getByRole("main").getByText("Nenhum treino guardado ainda.", { exact: false }).waitFor();
  const exported = await a.evaluate(async () => (await fetch("/api/export")).json());
  check(exported.profile.workout_habit_id === habit && exported.workout_logs.length >= 8, "exportação");
  await a.setViewportSize({ width: 360, height: 780 });
  await a.goto(EVO);
  await main.getByRole("heading", { name: "Recordes por exercício" }).waitFor();
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "a evolução cabe em 360 px");
  await shot("evolucao-360");
  step("cada pessoa só vê a própria evolução, e tudo cabe no celular pequeno");
});
