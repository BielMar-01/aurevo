// Treinos, terceira entrega: intervalado, rounds, tiros, contínuo, EMOM, AMRAP e por tempo.
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { closeModal, dialogsLeft, openRow } from "./modals.mjs";

await run(3154, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Tempo A");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  // Anota as vibrações pedidas: é como dá para ver quando o app avisa.
  await a.addInitScript(() => {
    window.__vibrations = [];
    navigator.vibrate = (pattern) => (window.__vibrations.push(JSON.stringify(pattern)), true);
  });
  const TRAIN = `${APP}/treinos/treinar`;
  await a.goto(TRAIN);
  const main = a.getByRole("main");
  const dialog = () => a.getByRole("dialog").last();
  const shot = async (name, full = false) => SHOTS && (await a.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }));
  const logs = () => rows("select * from workout_logs where owner_id=$1 order by started_at", [A.id]);
  const last = async () => (await logs()).at(-1);

  const KINDS = ["Intervalado", "Rounds", "Tiros", "Contínuo", "EMOM", "AMRAP", "Por tempo"];
  await main.getByRole("heading", { name: "Treino por tempo" }).waitFor();
  for (const name of KINDS) await main.getByRole("button", { name, exact: true }).waitFor();
  const open = async (kind) => {
    await main.getByRole("button", { name: kind, exact: true }).click();
    await dialog().getByRole("button", { name: "Começar" }).waitFor();
  };
  const duration = async (legend, minutes, seconds) => {
    await dialog().getByLabel(`${legend}: minutos`, { exact: true }).fill(String(minutes));
    await dialog().getByLabel(`${legend}: segundos`, { exact: true }).fill(String(seconds));
  };
  const field = (label, value) => dialog().getByLabel(label, { exact: true }).fill(String(value));
  const PREPARE = "Preparo antes de começar, em segundos";
  const begin = async () => {
    await dialog().getByRole("button", { name: "Começar" }).click();
    await dialogsLeft(a, 0);
  };
  const clock = main.getByRole("region", { name: "Cronômetro" });
  const phase = (name) => clock.getByRole("status").filter({ hasText: new RegExp(`^${name}$`) }).waitFor({ timeout: 15_000 });
  const time = (label = "Tempo restante da fase") => clock.getByRole("timer", { name: label }).innerText();
  const save = async () => {
    const before = (await logs()).length;
    await main.getByRole("button", { name: "Guardar treino" }).click();
    await main.getByRole("heading", { name: "Treino guardado" }).waitFor();
    return before;
  };
  const saved = async (before) => {
    await until(async () => (await logs()).length === before + 1, "gravado");
    return last();
  };
  const vibrations = () => a.evaluate(() => window.__vibrations.splice(0));
  step("a tela Treinar oferece os sete modelos por tempo");

  // ---------- intervalado ----------
  await open("Intervalado");
  await dialog().getByRole("button", { name: /^Usar Tabata/ }).click();
  check((await dialog().getByLabel("Esforço: segundos", { exact: true }).inputValue()) === "20" && (await dialog().getByLabel("Quantas rodadas", { exact: true }).inputValue()) === "8", "Tabata");
  await shot("tempo-configurar");
  await duration("Esforço", 0, 6);
  await duration("Pausa", 0, 3);
  await field("Quantas rodadas", 2);
  await field(PREPARE, 3);
  await vibrations();
  await begin();
  await phase("Prepare-se");
  check((await main.getByRole("navigation", { name: "Partes de Treinos" }).count()) === 0, "sem abas durante o treino");
  await phase("Esforço");
  await clock.getByText("Rodada 1 de 2").waitFor();
  await clock.getByText("A seguir: Pausa · 3 s").waitFor();
  await shot("tempo-esforco");
  await phase("Pausa");
  await shot("tempo-pausa");
  await phase("Esforço");
  await clock.getByText("Rodada 2 de 2").waitFor();
  await main.getByRole("heading", { name: "Fim!" }).waitFor({ timeout: 15_000 });
  const heard = await vibrations();
  check(heard.join() === "[400],[150,100,150],[400],[200,100,200,100,400]", "um aviso em cada troca e no fim: " + heard);
  await main.getByText("00:18 · 2 de 2 rodadas").waitFor();
  await shot("tempo-fim");
  let before = await save();
  let log = await saved(before);
  check(log.name === "Intervalado" && log.seconds === 18 && log.plan_id === null && log.exercises.length === 0, "registro: " + log.seconds);
  check(JSON.stringify(log.timer.result) === JSON.stringify({ rounds: 2, work_s: 12, completed: true }), "resultado: " + JSON.stringify(log.timer.result));
  await open("Intervalado");
  check((await dialog().getByLabel("Esforço: segundos", { exact: true }).inputValue()) === "6", "abre com os últimos valores");
  await closeModal(a);
  step("o intervalado passa sozinho por preparo, esforço e pausa, avisa em cada troca e guarda o resultado");

  // ---------- rounds ----------
  await open("Rounds");
  await duration("Tempo do round", 0, 12);
  await field("Avisar quando faltar (segundos; 0 não avisa)", 12);
  await dialog().getByRole("button", { name: "Começar" }).click();
  await dialog().getByText("O aviso precisa ser menor que o tempo do round.").waitFor();
  await field("Avisar quando faltar (segundos; 0 não avisa)", 9);
  await duration("Intervalo", 0, 5);
  await field("Quantos rounds", 2);
  await field(PREPARE, 0);
  await vibrations();
  await begin();
  await phase("Lute");
  await clock.getByText("Round 1 de 2").waitFor();
  await until(async () => (await a.evaluate(() => window.__vibrations)).includes("[80,80,80,80,80]"), "aviso dos segundos finais");
  step("os rounds de luta avisam nos segundos finais, e um aviso maior que o round é recusado");

  // ---------- pausa, pular e recarregar ----------
  await main.getByRole("button", { name: "Pausar" }).click();
  await phase("Em pausa");
  const frozen = await time();
  await a.waitForTimeout(2200);
  check((await time()) === frozen, "parado na pausa");
  await a.reload();
  await phase("Em pausa");
  check((await time()) === frozen, "igual depois de recarregar");
  await main.getByRole("button", { name: "Continuar" }).click();
  const skip = main.getByRole("button", { name: "Pular fase" });
  await phase("Lute");
  check((await skip.count()) === 0, "o round não se pula");
  await phase("Intervalo");
  await skip.waitFor();
  await a.goto(`${APP}/hoje`);
  await main.getByRole("link", { name: /Treino em andamento.*Rounds/ }).waitFor();
  await a.goto(`${TRAIN}?ficha=qualquer`);
  await main.getByText("Há um treino em andamento.", { exact: false }).waitFor();
  await main.getByRole("button", { name: "Descartar" }).click();
  await main.getByRole("heading", { name: "Treino por tempo" }).waitFor();
  check((await logs()).length === 1, "descartado não grava");
  step("pausa, pula, aguenta recarregar, aparece em Hoje e, descartado, não grava nada");

  // ---------- sem internet, com o app fechado no meio ----------
  await until(async () => a.evaluate(async () => Boolean(await (await caches.open("aurevo-pages-v1")).match("/treinos/treinar"))), "tela guardada");
  await a.context().setOffline(true);
  await open("Intervalado");
  await duration("Esforço", 0, 3);
  await duration("Pausa", 0, 0);
  await field("Quantas rodadas", 2);
  await field(PREPARE, 0);
  await begin();
  await a.goto("about:blank");
  await a.waitForTimeout(7500);
  await a.goto(TRAIN);
  await main.getByRole("heading", { name: "Fim!" }).waitFor();
  await main.getByText("00:06 · 2 de 2 rodadas").waitFor();
  check((await vibrations()).length === 0, "voltar depois não toca aviso atrasado");
  before = await save();
  await main.getByText("aguardando envio", { exact: false }).first().waitFor();
  await a.context().setOffline(false);
  log = await saved(before);
  check(log.seconds === 6 && Math.abs((log.finished_at - log.started_at) / 1000 - 6) < 1, "o fim é quando o treino acabou, não quando o app abriu");
  step("sem internet e com o app fechado, o tempo segue certo e o registro sobe depois");

  // ---------- tiros por distância ----------
  await open("Tiros");
  await duration("Aquecimento", 0, 0);
  await dialog().getByLabel("Cada tiro é por").selectOption({ label: "Distância" });
  await field("Distância do tiro, em metros", 200);
  await duration("Recuperação", 0, 30);
  await field("Quantos tiros", 2);
  await duration("Volta à calma", 0, 0);
  await begin();
  await phase("Tiro");
  await until(async () => (await time("Tempo da fase")) >= "00:02", "conta para cima");
  await shot("tempo-tiro");
  await main.getByRole("button", { name: "Terminei o tiro" }).click();
  await phase("Recuperação");
  await main.getByRole("button", { name: "Pular fase" }).click();
  await phase("Tiro");
  await until(async () => (await time("Tempo da fase")) >= "00:01", "segundo tiro");
  await main.getByRole("button", { name: "Terminei o tiro" }).click();
  await main.getByRole("heading", { name: "Fim!" }).waitFor();
  check((await main.getByLabel("Distância em km (opcional)").inputValue()) === "0,4", "distância sugerida");
  before = await save();
  log = await saved(before);
  const { splits, distance_m, rounds } = log.timer.result;
  check(rounds === 2 && distance_m === 400 && splits.length === 2 && splits[0] >= 2 && splits[1] >= 1, "tiros: " + JSON.stringify(log.timer.result));
  step("o tiro por distância espera o toque, guarda o tempo de cada um e soma a distância");

  // ---------- contínuo ----------
  await open("Contínuo");
  await duration("Meta de tempo (0 é sem meta)", 0, 0);
  await begin();
  await phase("Valendo");
  await until(async () => (await time("Tempo da fase")) >= "00:02", "conta para cima");
  await main.getByRole("button", { name: "Terminar", exact: true }).click();
  await main.getByRole("heading", { name: "Fim!" }).waitFor();
  await main.getByLabel("Distância em km (opcional)").fill("longe");
  await main.getByRole("button", { name: "Guardar treino" }).click();
  await main.getByText("Escreva a distância em quilômetros", { exact: false }).waitFor();
  await main.getByLabel("Distância em km (opcional)").fill("0,5");
  await main.getByText(/500 m · \d+:\d\d\/km/).waitFor();
  before = await save();
  log = await saved(before);
  check(log.timer.config.kind === "continuous" && log.timer.result.distance_m === 500, "contínuo");
  step("o contínuo anota a distância no fim e calcula o ritmo");

  // ---------- AMRAP ----------
  await open("AMRAP");
  await duration("Tempo total", 1, 0);
  await field("O que fazer (opcional)", "5 barras e 10 flexões");
  await field(PREPARE, 0);
  await begin();
  await phase("Valendo");
  await main.getByText("5 barras e 10 flexões").waitFor();
  check((await main.getByRole("button", { name: "Pular fase" }).count()) === 0, "no AMRAP não há o que pular");
  const count = main.getByRole("status", { name: "Rodadas contadas" });
  for (let i = 0; i < 3; i++) {
    await main.getByRole("button", { name: "Contar uma rodada" }).click();
    await until(async () => (await count.innerText()) === String(i + 1), "contou " + (i + 1));
  }
  await main.getByRole("button", { name: "Tirar uma rodada" }).click();
  await until(async () => (await count.innerText()) === "2", "tirou");
  await a.setViewportSize({ width: 360, height: 740 });
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "cabe em 360 px");
  await shot("tempo-amrap-360", true);
  await a.setViewportSize({ width: 390, height: 844 });
  await a.waitForTimeout(1100);
  await main.getByRole("button", { name: "Encerrar treino" }).click();
  await main.getByRole("heading", { name: "Treino encerrado" }).waitFor();
  before = await save();
  log = await saved(before);
  check(log.timer.result.rounds === 2 && log.timer.result.completed === false && log.timer.config.note === "5 barras e 10 flexões", "amrap: " + JSON.stringify(log.timer));
  step("no AMRAP a pessoa conta as rodadas; encerrando antes, fica marcado");

  // ---------- por tempo ----------
  await open("Por tempo");
  await duration("Limite (0 é sem limite)", 10, 0);
  await field(PREPARE, 0);
  await begin();
  await phase("Valendo");
  await clock.getByText(/^Limite em /).waitFor();
  await until(async () => (await time("Tempo da fase")) >= "00:02", "cronômetro para cima");
  await main.getByRole("button", { name: "Terminei", exact: true }).click();
  await main.getByRole("heading", { name: "Fim!" }).waitFor();
  before = await save();
  log = await saved(before);
  check(log.timer.config.cap_s === 600 && log.timer.result.completed === true && log.seconds >= 2, "por tempo");
  step("no Por tempo o relógio conta para cima até a pessoa terminar, com limite");

  // ---------- EMOM encerrado no preparo ----------
  await open("EMOM");
  await field("Quantos minutos", 5);
  await field(PREPARE, 30);
  await begin();
  await phase("Prepare-se");
  await main.getByRole("button", { name: "Encerrar treino" }).click();
  await main.getByText("Não há o que guardar.", { exact: false }).waitFor();
  await main.getByRole("button", { name: "Fechar" }).click();
  await open("EMOM");
  await field(PREPARE, 30);
  await begin();
  await main.getByRole("button", { name: "Pular fase" }).click();
  await phase("Vai");
  await clock.getByText("Minuto 1 de 5").waitFor();
  check((await main.getByRole("button", { name: "Pular fase" }).count()) === 0, "o minuto não se pula");
  await clock.getByText("A seguir: Vai · 1 min").waitFor();
  await main.getByRole("button", { name: "Descartar" }).click();
  await main.getByRole("heading", { name: "Treino por tempo" }).waitFor();
  step("no EMOM o preparo se pula e o minuto não; encerrado antes do esforço, não guarda nada");

  // ---------- histórico ----------
  const recent = main.getByRole("list", { name: "Últimos treinos" });
  await until(async () => (await recent.getByRole("listitem").count()) === (await logs()).length, "lista");
  await shot("tempo-historico", true);
  let details = await openRow(main, a, "AMRAP");
  for (const text of ["5 barras e 10 flexões", "1 min no total", "Não, foi encerrado antes"]) await details.getByText(text, { exact: true }).waitFor();
  await closeModal(a);
  details = await openRow(main, a, "Tiros");
  await details.getByText("Cada tiro").waitFor();
  await shot("tempo-detalhes");
  const total = (await logs()).length;
  await details.getByRole("button", { name: "Excluir treino" }).click();
  await dialogsLeft(a, 0);
  await until(async () => (await logs()).length === total - 1, "excluído");
  const exported = await a.evaluate(async () => (await fetch("/api/export")).json());
  check(exported.workout_logs.every((l) => l.timer && l.exercises.length === 0), "exportação com o tempo");
  step("o histórico mostra o modelo e o resultado, deixa excluir e sai na cópia dos dados");

  // ---------- sair com cronômetro aberto ----------
  await open("Contínuo");
  await begin();
  await phase("Valendo");
  await a.setViewportSize({ width: 1280, height: 860 });
  await shot("tempo-computador");
  a.removeAllListeners("dialog");
  a.on("dialog", (d) => { a.questions.push(d.message()); void d.dismiss(); });
  const mark = a.questions.length;
  await a.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: "Sair da conta" }).click();
  await until(async () => a.questions.slice(mark).some((q) => q.startsWith("Há um treino em andamento")), "pergunta antes de sair");
  await a.waitForTimeout(800);
  check(a.url() === TRAIN, "ficou");
  step("sair da conta com um cronômetro correndo pergunta antes");
});
