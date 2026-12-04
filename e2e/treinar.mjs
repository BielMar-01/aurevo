// Treinos, segunda entrega: treinar, cronômetros, carga da última vez e uso sem internet.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { closeModal, dialogsLeft, historySettled, openRow } from "./modals.mjs";

await run(3153, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Treinar A");
  const B = await createUser("Teste Treinar B");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");
  const shot = async (name, page = a, full = true) =>
    SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }));
  const logs = (user = A) => rows("select * from workout_logs where owner_id=$1 order by started_at", [user.id]);
  const TRAIN = `${APP}/treinos/treinar`;

  const home = async (user) => (await rows("select id from spaces where owner_id=$1 and kind='personal'", [user.id]))[0].id;
  const entry = (exercise, name, muscle, more) => ({ id: randomUUID(), exercise, name, muscle, ...more });

  // ---------- sem fichas ----------
  await main.getByRole("link", { name: /^Treinos/ }).click();
  await a.waitForURL(TRAIN);
  await main.getByText("Você ainda não tem fichas.", { exact: false }).waitFor();
  await main.getByRole("button", { name: "Começar treino livre" }).waitFor();
  step("o atalho de Hoje leva para Treinar, que sem fichas oferece o treino livre");

  const planId = randomUUID();
  await rows("insert into workout_plans (id, space_id, owner_id, name, entries) values ($1,$2,$3,'Treino A',$4)", [
    planId, await home(A), A.id, JSON.stringify([
      entry("supino-reto", "Supino reto com barra", "chest", { sets: 3, reps: 10, load_g: 20000, rest_s: 90 }),
      entry("agachamento-barra", "Agachamento com barra", "quads", { sets: 2, reps: 8, load_g: 40000, rest_s: 3 }),
      entry("prancha", "Prancha", "core", { sets: 1, seconds: 45, rest_s: 0 }),
    ]),
  ]);
  // Um treino anterior, para a carga já vir preenchida.
  await rows(
    "insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises) values ($1,$2,'Antigo',now() - interval '3 days',now() - interval '3 days',1800,$3)",
    [randomUUID(), A.id, JSON.stringify([entry("supino-reto", "Supino reto com barra", "chest", { rest_s: 90, sets: [{ reps: 10, load_g: 30000 }, { reps: 8, load_g: 32500 }] })])],
  );

  // ---------- começar pela ficha ----------
  await a.goto(`${APP}/treinos/fichas/${planId}`);
  await main.getByRole("link", { name: "Treinar esta ficha" }).click();
  await a.waitForURL(`${TRAIN}?ficha=${planId}`);
  // Começa depois de o treino anterior chegar ao aparelho.
  await main.getByRole("list", { name: "Últimos treinos" }).getByText("Antigo", { exact: true }).waitFor();
  await main.getByRole("button", { name: "Começar: Treino A" }).click();
  const clock = main.getByRole("timer", { name: "Tempo de treino" });
  await clock.waitFor();
  const field = (label) => main.getByLabel(label, { exact: true });
  const load = (n, name = "Supino reto com barra") => field(`Carga em kg, série ${n}, ${name}`);
  const reps = (n, name = "Supino reto com barra") => field(`Repetições, série ${n}, ${name}`);
  const done = (n, name = "Supino reto com barra") => main.getByRole("button", { name: `Feita: série ${n}, ${name}`, exact: true });
  const values = async (n) => [await reps(n).inputValue(), await load(n).inputValue()].join("/");
  check((await values(1)) === "10/30" && (await values(2)) === "10/32,5" && (await values(3)) === "10/32,5", "carga da última vez: " + [await values(1), await values(2), await values(3)]);
  check((await load(1, "Agachamento com barra").inputValue()) === "40", "primeira vez: a carga da ficha");
  check((await field("Segundos, série 1, Prancha").inputValue()) === "45", "tempo da ficha");
  await shot("treinar-inicio");
  step("começa pela ficha, com as séries prontas e a carga da última vez preenchida");

  // ---------- relógio e pausa ----------
  await until(async () => (await clock.innerText()) >= "00:02", "o relógio anda");
  await main.getByRole("button", { name: "Pausar" }).click();
  await main.getByText("Treino em pausa").waitFor();
  const frozen = await clock.innerText();
  await a.waitForTimeout(2200);
  check((await clock.innerText()) === frozen, "parado na pausa");
  await main.getByRole("button", { name: "Continuar" }).click();
  await until(async () => (await clock.innerText()) > frozen, "voltou a andar");
  step("o cronômetro do treino anda, para na pausa e continua de onde estava");

  // ---------- séries e descanso ----------
  await load(1).fill("35");
  await load(1).blur();
  await until(async () => (await load(2).inputValue()) === "32,5", "série diferente não muda");
  await load(2).fill("35");
  await load(2).blur();
  await until(async () => (await load(3).inputValue()) === "35", "a seguinte, igual, acompanha");
  await load(3).fill("muito");
  await load(3).blur();
  await until(async () => (await load(3).inputValue()) === "35", "o que não serve volta");
  await reps(1).fill("12");
  // Marcar logo depois de digitar, sem sair do campo antes.
  await done(1).click();
  await until(async () => (await done(1).getAttribute("aria-pressed")) === "true", "marcada");
  const rest = a.getByRole("region", { name: "Descanso" });
  await rest.waitFor();
  const left = async () => {
    const [m, s] = (await rest.getByRole("timer").innerText()).split(":").map(Number);
    return m * 60 + s;
  };
  const first = await left();
  check(first >= 86 && first <= 90, "descanso de 90 s: " + first);
  await until(async () => (await left()) < first, "contagem regressiva");
  await rest.getByRole("button", { name: "+15 s" }).click();
  await until(async () => (await left()) > 95, "somou");
  await rest.getByRole("button", { name: "−15 s" }).click();
  await until(async () => (await left()) <= first, "tirou");
  await shot("treinar-descanso", a, false);
  check((await rest.boundingBox()).height <= 76, "a barra de descanso ocupa uma linha: " + (await rest.boundingBox()).height);
  await rest.getByRole("button", { name: "Pular" }).click();
  await rest.waitFor({ state: "detached" });
  await done(1).click();
  await until(async () => (await done(1).getAttribute("aria-pressed")) === "false", "desmarcada");
  await done(1).click();
  await rest.waitFor();
  await done(1, "Agachamento com barra").click();
  await rest.getByText("Descanso acabou").waitFor({ timeout: 10_000 });
  await rest.getByRole("button", { name: "Fechar" }).click();
  await rest.waitFor({ state: "detached" });
  step("marcar a série começa o descanso, que dá para somar, tirar e pular, e avisa quando acaba");

  // ---------- ajustar o treino ----------
  await main.getByRole("button", { name: "Mais uma série: Supino reto com barra" }).click();
  await until(async () => (await load(4).count()) === 1 && (await load(4).inputValue()) === "35", "série nova igual à última");
  await main.getByRole("button", { name: "Tirar a última série: Supino reto com barra" }).click();
  await until(async () => (await load(4).count()) === 0, "série tirada");
  const asked = a.questions.length;
  // O desenho do corpo e o resumo ficam na própria tela do exercício, sem abrir nada.
  await main.getByRole("img", { name: "Músculos trabalhados: Quadríceps, Glúteos" }).first().waitFor({ state: "attached" });
  await main.getByText("Barra nas costas, desça com quadril para trás", { exact: false }).waitFor({ state: "attached" });
  check(a.questions.length === asked, "ver o desenho não pergunta nada");
  await main.getByRole("button", { name: "Adicionar exercício" }).click();
  await a.getByRole("dialog").getByLabel("Buscar exercício").fill("crucifixo com");
  await a.getByRole("dialog").getByRole("button", { name: /^Crucifixo com halteres/ }).click();
  await dialogsLeft(a, 0);
  await main.getByRole("region", { name: "Crucifixo com halteres" }).waitFor();
  check(a.questions.length === asked, "escolher um exercício não pergunta se descarta");
  await main.getByRole("button", { name: "Tirar do treino: Crucifixo com halteres" }).click();
  await until(async () => (await main.getByRole("region", { name: "Crucifixo com halteres" }).count()) === 0, "tirado");
  await a.setViewportSize({ width: 360, height: 740 });
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "cabe em 360 px");
  await shot("treinar-360");
  await a.setViewportSize({ width: 390, height: 844 });
  step("dá para pôr e tirar séries e exercícios, e o desenho do corpo e o resumo ficam na tela do exercício");

  // ---------- nada se perde ----------
  const before = await clock.innerText();
  await a.reload();
  await clock.waitFor();
  check((await clock.innerText()) >= before, "o tempo continua");
  check((await values(1)) === "12/35" && (await done(1).getAttribute("aria-pressed")) === "true", "séries mantidas: " + (await values(1)));
  await a.goto(`${APP}/hoje`);
  await main.getByRole("link", { name: /Treino em andamento/ }).waitFor();
  await a.goto(`${TRAIN}?ficha=${randomUUID()}`);
  await main.getByText("Há um treino em andamento.", { exact: false }).waitFor();
  step("recarregar não perde nada, e Hoje avisa que há um treino em andamento");

  // ---------- sem internet ----------
  await a.goto(TRAIN);
  await clock.waitFor();
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/treinos/treinar"))), "tela guardada");
  await a.context().setOffline(true);
  await a.reload();
  await clock.waitFor();
  await a.goto(`${APP}/treinos`).catch(() => {});
  await a.waitForURL(TRAIN);
  await clock.waitFor();
  await done(2).click();
  await until(async () => (await done(2).getAttribute("aria-pressed")) === "true", "marca sem rede");
  await a.getByRole("region", { name: "Descanso" }).getByRole("button", { name: "Pular" }).click();
  const question = a.questions.length;
  await main.getByRole("button", { name: "Terminar treino" }).click();
  await main.getByRole("heading", { name: "Treino guardado" }).waitFor();
  check(a.questions.slice(question).some((q) => q.startsWith("Faltam 3 séries.")), "avisa o que falta: " + a.questions.slice(question));
  await main.getByText("aguardando envio", { exact: false }).first().waitFor();
  check((await logs()).length === 1, "ainda só o antigo no servidor");
  await shot("treinar-guardado-offline");
  // A tela guardada sem rede já tem o treino terminado, e o próximo vem com a carga nova.
  await a.reload();
  await main.getByRole("button", { name: "Começar: Treino A" }).click();
  await clock.waitFor();
  check((await load(1).inputValue()) === "35" && (await load(2).inputValue()) === "35", "carga do treino de agora há pouco, ainda sem rede");
  await main.getByRole("button", { name: "Descartar" }).click();
  await main.getByRole("button", { name: "Começar: Treino A" }).waitFor();
  await a.context().setOffline(false);
  await until(async () => (await logs()).length === 2, "enviado quando a internet voltou");
  const saved = (await logs())[1];
  check(saved.plan_id === planId && saved.name === "Treino A" && saved.seconds >= 3, "registro: " + saved.seconds);
  const sets = saved.exercises.map((e) => `${e.exercise}:${e.sets.map((s) => `${s.reps}x${s.load_g}`).join(",")}`).join(" ");
  check(sets === "supino-reto:12x35000,10x35000 agachamento-barra:8x40000", "só o que foi feito: " + sets);
  await until(async () => (await main.getByText("aguardando envio", { exact: false }).count()) === 0, "aviso sumiu");
  check((await rows("select 1 from activity_days where user_id=$1 and day=(now() at time zone 'America/Sao_Paulo')::date", [A.id])).length === 1, "dia ativo");
  step("treina e termina sem internet; o registro sobe depois, só com o que foi feito");

  // ---------- histórico ----------
  const recent = main.getByRole("list", { name: "Últimos treinos" });
  await until(async () => (await recent.getByRole("listitem").count()) === 2, "dois treinos");
  const details = await openRow(main, a, "Treino A");
  await details.getByText("12 rep. com 35 kg, 10 rep. com 35 kg").waitFor();
  await shot("treinar-detalhes", a, false);
  await closeModal(a);
  const old = await openRow(main, a, "Antigo");
  await old.getByRole("button", { name: "Excluir treino" }).click();
  await dialogsLeft(a, 0);
  await until(async () => (await logs()).length === 1, "excluído no servidor");
  await until(async () => (await recent.getByRole("listitem").count()) === 1, "fora da lista");
  step("os últimos treinos mostram o que foi feito, e dá para excluir um");

  // ---------- treino livre e descarte ----------
  await main.getByRole("button", { name: "Começar treino livre" }).click();
  await main.getByText("Adicione o primeiro exercício do treino.").waitFor();
  const q = a.questions.length;
  await main.getByRole("button", { name: "Terminar treino" }).click();
  await main.getByRole("button", { name: "Começar treino livre" }).waitFor();
  check(a.questions.slice(q).some((text) => text.startsWith("Nenhuma série foi marcada")), "sem nada feito, pergunta antes de descartar");
  await main.getByRole("button", { name: "Começar treino livre" }).click();
  await main.getByRole("button", { name: "Adicionar exercício" }).click();
  await a.getByRole("dialog").getByLabel("Buscar exercício").fill("flexão de");
  await a.getByRole("dialog").getByRole("button", { name: /^Flexão de braço/ }).click();
  await dialogsLeft(a, 0);
  await done(1, "Flexão de braço").click();
  await main.getByRole("button", { name: "Terminar treino" }).click();
  await main.getByRole("heading", { name: "Treino guardado" }).waitFor();
  await until(async () => (await logs()).some((l) => l.name === "Treino livre" && l.plan_id === null), "treino livre gravado");
  step("o treino livre começa vazio; sem nada marcado, nada é guardado");

  // ---------- privacidade ----------
  const couple = randomUUID();
  await rows("insert into spaces (id, kind, name, owner_id) values ($1,'couple','Casal',$2)", [couple, A.id]);
  await rows("insert into space_members (space_id, user_id, display_name, role) values ($1,$2,'Teste Treinar B','member')", [couple, B.id]);
  await rows("update workout_plans set space_id=$1 where id=$2", [couple, planId]);
  const b = await signedIn(B);
  const bMain = b.getByRole("main");
  await b.goto(TRAIN);
  await bMain.getByText("Casal · de Teste Treinar A", { exact: false }).waitFor();
  check((await bMain.getByRole("heading", { name: "Últimos treinos" }).count()) === 0, "não vê o histórico da outra pessoa");
  await bMain.getByRole("button", { name: "Começar: Treino A" }).click();
  check((await bMain.getByLabel("Carga em kg, série 1, Supino reto com barra", { exact: true }).inputValue()) === "20", "a carga não vaza: vem a da ficha");
  await bMain.getByRole("button", { name: "Feita: série 1, Supino reto com barra", exact: true }).click();
  await bMain.getByRole("button", { name: "Terminar treino" }).click();
  await until(async () => (await logs(B)).length === 1, "treino de B");
  await a.reload();
  await until(async () => (await main.getByRole("list", { name: "Últimos treinos" }).getByRole("listitem").count()) === 2, "A continua com os seus");
  const exported = await a.evaluate(async () => (await fetch("/api/export")).json());
  check(exported.workout_logs.length === 2 && exported.workout_logs.every((l) => l.owner_id === A.id), "exportação só com os próprios");
  step("a ficha compartilhada dá para treinar, mas cada pessoa vê só os próprios treinos e cargas");

  // ---------- sair com treino aberto ----------
  await historySettled(a);
  await main.getByRole("button", { name: "Começar treino livre" }).click();
  await clock.waitFor();
  let answer = false;
  a.removeAllListeners("dialog");
  a.on("dialog", (d) => { a.questions.push(d.message()); void (answer ? d.accept() : d.dismiss()); });
  await a.setViewportSize({ width: 1280, height: 860 });
  await shot("treinar-computador", a, false);
  const mark = a.questions.length;
  await a.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: "Sair da conta" }).click();
  await until(async () => a.questions.slice(mark).some((text) => text.startsWith("Há um treino em andamento")), "pergunta antes de sair");
  await a.waitForTimeout(800);
  check(a.url() === TRAIN, "ficou: " + a.url());
  await clock.waitFor();
  answer = true;
  await a.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: "Sair da conta" }).click();
  await a.waitForURL(`${APP}/entrar`);
  const stored = await a.evaluate(() => new Promise((resolve) => {
    const request = indexedDB.open("aurevo", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("state");
    request.onsuccess = () => {
      const read = request.result.transaction("state").objectStore("state").get("today");
      read.onsuccess = () => resolve(read.result ?? null);
    };
  }));
  check(stored === null, "o aparelho fica sem nada");
  step("sair com um treino aberto pergunta antes; saindo, nada fica no aparelho");
});
