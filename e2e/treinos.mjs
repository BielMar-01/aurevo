// Treinos, primeira entrega: exercícios, animações, fichas e compartilhamento.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";
import { closeModal, dialogsLeft, historySettled, openRow } from "./modals.mjs";

await run(3152, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Treino A");
  const B = await createUser("Teste Treino B");
  const a = await signedIn(A);
  const main = a.getByRole("main");
  const dialog = () => a.getByRole("dialog").last();
  const plans = () => rows("select * from workout_plans where owner_id=$1 order by created_at", [A.id]);
  const entries = async (name = "Treino A") => (await plans()).find((p) => p.name === name)?.entries ?? [];
  const shot = async (name, page = a) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }));

  // ---------- como chegar ----------
  await a.getByRole("main").getByRole("link", { name: /^Treinos/ }).waitFor();
  await a.getByRole("link", { name: "Treinos", exact: true }).first().click();
  await a.waitForURL(`${APP}/treinos`);
  await main.getByText("Nenhuma ficha ainda", { exact: false }).waitFor();
  await a.setViewportSize({ width: 360, height: 780 });
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, "cabe em 360 px");
  const topOf = async (name) => (await a.getByRole("link", { name, exact: true }).first().boundingBox()).y;
  check(Math.abs((await topOf("Treinos")) - (await topOf("Perfil"))) < 4, "os atalhos do topo ficam numa linha só");
  await shot("treinos-vazio-360");
  await a.setViewportSize({ width: 390, height: 844 });
  step("no celular, Treinos fica no topo e há um atalho em Hoje");

  // ---------- biblioteca ----------
  await main.getByRole("link", { name: "Exercícios", exact: true }).click();
  await a.waitForURL(`${APP}/treinos/exercicios`);
  const library = main.getByRole("list", { name: "Exercícios" });
  const count = () => library.getByRole("listitem").count();
  await library.waitFor();
  const all = await count();
  check(all >= 70, "catálogo: " + all);
  await main.getByLabel("Buscar exercício").fill("TRICEPS polia");
  await until(async () => (await count()) === 1, "busca sem acento");
  await main.getByLabel("Buscar exercício").fill("");
  await main.getByLabel("Músculo").selectOption({ label: "Ombros" });
  await main.getByLabel("Modalidade").selectOption({ label: "Kettlebell" });
  await until(async () => (await count()) === 1 && (await library.getByText("Desenvolvimento com kettlebell", { exact: true }).count()) === 1, "dois filtros");
  await main.getByLabel("Buscar exercício").fill("zzz");
  await main.getByText("Nenhum exercício com esses filtros.").waitFor();
  await main.getByLabel("Buscar exercício").fill("");
  await main.getByLabel("Músculo").selectOption("");
  await main.getByLabel("Modalidade").selectOption("");
  await until(async () => (await count()) === all, "filtros limpos");
  await shot("treinos-biblioteca");
  step("a busca ignora acento e combina com os filtros de músculo e modalidade");

  // ---------- animação ----------
  const questions = a.questions.length;
  for (const name of ["Agachamento com barra", "Flexão de braço", "Kettlebell swing", "Corrida"]) {
    const details = await openRow(main, a, name);
    const drawing = details.getByRole("img", { name: `Animação: ${name}` });
    await drawing.waitFor();
    const before = await drawing.innerHTML();
    await until(async () => (await drawing.innerHTML()) !== before, "em movimento: " + name);
    if (name === "Kettlebell swing") {
      await details.getByRole("button", { name: "Pausar" }).click();
      const still = await drawing.innerHTML();
      await a.waitForTimeout(700);
      check((await drawing.innerHTML()) === still, "pausada");
      await details.getByRole("slider", { name: "Posição do movimento" }).fill("500");
      await until(async () => (await drawing.innerHTML()) !== still, "a barra muda a posição");
      await details.getByRole("button", { name: "Câmera lenta" }).click();
      await details.getByText("Ver posições paradas").click();
      check((await details.getByRole("img", { name: new RegExp(`^${name}: `) }).count()) === 3, "três posições");
      if (SHOTS) await a.screenshot({ path: `${SHOTS}/treinos-animacao.png` });
    }
    await closeModal(a);
  }
  check(a.questions.length === questions, "olhar a animação não pergunta se quer descartar");
  const press = await openRow(main, a, "Leg press");
  check((await press.getByRole("img").count()) === 0, "sem animação, sem figura");
  await press.getByText("Crie uma ficha para guardar este exercício nela.").waitFor();
  await closeModal(a);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const calm = await openRow(main, a, "Flexão de braço");
  await calm.getByRole("button", { name: "Tocar" }).waitFor();
  await closeModal(a);
  step("os quatro movimentos animam, pausam e andam pela barra; com menos movimento, começam parados");

  // ---------- ficha ----------
  await a.goto(`${APP}/treinos`);
  await main.getByRole("button", { name: "Nova ficha" }).click();
  await dialog().getByLabel("Nome da ficha").fill("Treino A");
  check((await dialog().getByLabel("Quem vê").count()) === 0, "sozinho, não pergunta quem vê");
  await dialog().getByRole("button", { name: "Criar ficha" }).click();
  await a.waitForURL(/\/treinos\/fichas\//);
  await dialogsLeft(a, 0);
  await main.getByText("Esta ficha ainda não tem exercícios.").waitFor();
  await main.getByText("Só você", { exact: true }).waitFor();
  const sheetUrl = a.url();
  await a.goBack();
  await a.waitForURL(`${APP}/treinos`);
  await main.getByRole("link", { name: /Treino A.*Sem exercícios ainda/ }).click();
  await a.waitForURL(sheetUrl);
  check((await plans()).length === 1, "uma ficha só");
  step("a ficha nasce só sua, abre em seguida, e o voltar leva para a lista");

  const add = async (search, name) => {
    await main.getByRole("button", { name: "Adicionar exercício" }).click();
    await dialog().getByLabel("Buscar exercício").fill(search);
    await dialog().getByRole("button", { name: new RegExp(`^${name}`) }).click();
  };
  const send = async () => {
    await dialog().getByRole("button", { name: "Adicionar à ficha" }).click();
    await dialogsLeft(a, 0);
  };
  const row = (name) => main.getByRole("list", { name: "Exercícios da ficha" }).getByRole("listitem").filter({ hasText: name });

  await add("supino reto", "Supino reto com barra");
  await dialog().getByLabel("Séries").fill("4");
  await dialog().getByLabel("Carga em kg (opcional)").fill("muito");
  await dialog().getByRole("button", { name: "Adicionar à ficha" }).click();
  await dialog().getByText("Escreva a carga em quilos", { exact: false }).waitFor();
  await dialog().getByLabel("Carga em kg (opcional)").fill("22,5");
  await dialog().getByLabel("Descanso em segundos").fill("90");
  await send();
  await row("Supino reto com barra").getByText("4 × 10 · 22,5 kg · descanso 1 min 30 s").waitFor();
  await add("prancha lateral", "Prancha lateral");
  check((await dialog().getByLabel("Contar por").inputValue()) === "time", "prancha conta por tempo");
  await dialog().getByLabel("Minutos").fill("0");
  await dialog().getByLabel("Segundos", { exact: true }).fill("45");
  await dialog().getByLabel("Descanso em segundos").fill("0");
  await send();
  await row("Prancha lateral").getByText("1 × 45 s", { exact: true }).waitFor();
  await add("agachamento com barra", "Agachamento com barra");
  await send();
  await until(async () => (await entries()).length === 3, "três no banco");
  const [first] = await entries();
  check(first.load_g === 22500 && first.rest_s === 90 && first.sets === 4 && first.reps === 10, "gravado: " + JSON.stringify(first));
  await shot("treinos-ficha");
  step("adiciona exercícios por repetições ou por tempo, com carga e descanso conferidos");

  let details = await openRow(main, a, "Agachamento com barra");
  await details.getByRole("img", { name: "Animação: Agachamento com barra" }).waitFor();
  const order = async () => (await entries()).map((e) => e.exercise).join();
  await details.getByRole("button", { name: "Subir" }).click();
  await until(async () => (await order()) === "supino-reto,agachamento-barra,prancha-lateral", "subiu");
  await details.getByRole("button", { name: "Subir" }).click();
  await until(async () => (await order()) === "agachamento-barra,supino-reto,prancha-lateral", "no topo");
  await until(async () => (await details.getByRole("button", { name: "Subir" }).count()) === 0, "no topo não sobe");
  await details.getByRole("button", { name: "Editar: Agachamento com barra" }).click();
  await dialog().getByLabel("Repetições por série").fill("8");
  await dialog().getByLabel("Carga em kg (opcional)").fill("1000");
  await dialog().getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(a, 1);
  await until(async () => (await entries())[0].load_g === 1_000_000, "carga máxima");
  // A tela se atualiza um instante depois de o modal fechar.
  await dialog().getByText("1.000 kg", { exact: true }).waitFor();
  await dialog().getByRole("button", { name: "Editar: Agachamento com barra" }).click();
  const typed = await dialog().getByLabel("Carga em kg (opcional)").inputValue();
  check(typed === "1000", "a carga volta sem ponto de milhar: [" + typed + "] diálogos " + (await a.getByRole("dialog").count()));
  await dialog().getByLabel("Carga em kg (opcional)").fill("60");
  await dialog().getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(a, 1);
  await until(async () => (await entries())[0].load_g === 60_000, "editado");
  await closeModal(a);
  await row("Agachamento com barra").getByText("3 × 8 · 60 kg", { exact: false }).waitFor();
  details = await openRow(main, a, "Prancha lateral");
  await details.getByRole("button", { name: "Tirar da ficha" }).click();
  await dialogsLeft(a, 0);
  await until(async () => (await entries()).length === 2, "tirou");
  step("reordena, edita e tira exercícios sem sair da ficha");

  // ---------- exercício próprio ----------
  await a.goto(`${APP}/treinos/exercicios`);
  await main.getByRole("button", { name: "Criar exercício" }).click();
  await dialog().getByLabel("Nome do exercício").fill("Remada no TRX");
  await dialog().getByLabel("Músculo principal").selectOption({ label: "Costas" });
  await dialog().getByLabel("Modalidade").selectOption({ label: "Peso do corpo" });
  await dialog().getByRole("button", { name: "Criar exercício" }).click();
  await dialogsLeft(a, 0);
  await main.getByLabel("Buscar exercício").fill("trx");
  await main.getByText("criado por você", { exact: false }).waitFor();
  details = await openRow(main, a, "Remada no TRX");
  await details.getByRole("button", { name: "Adicionar a uma ficha" }).click();
  await dialog().getByRole("button", { name: "Adicionar à ficha" }).click();
  await dialogsLeft(a, 1);
  await until(async () => (await entries()).length === 3, "na ficha");
  await dialog().getByRole("button", { name: "Excluir o exercício Remada no TRX" }).click();
  await dialogsLeft(a, 0);
  await until(async () => (await rows("select 1 from custom_exercises where owner_id=$1", [A.id])).length === 0, "excluído");
  check((await entries()).some((e) => e.name === "Remada no TRX"), "continua na ficha");
  step("cria um exercício próprio, põe na ficha, e excluí-lo não estraga a ficha");

  // ---------- pelo + ----------
  await a.goto(`${APP}/treinos`);
  await a.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: "Criar" }).click();
  const options = dialog().getByRole("button").filter({ hasNotText: /^$/ });
  check((await options.first().innerText()).trim() === "Ficha de treino", "em Treinos, a ficha vem primeiro");
  await shot("treinos-mais");
  await options.first().click();
  await dialog().getByLabel("Nome da ficha").fill("Treino B");
  await dialog().getByRole("button", { name: "Criar ficha" }).click();
  await a.waitForURL(/\/treinos\/fichas\//);
  await dialogsLeft(a, 0);
  await main.getByRole("heading", { name: "Treino B" }).waitFor();
  await a.goto(`${APP}/hoje`);
  await a.getByRole("navigation", { name: "Principal" }).getByRole("button", { name: "Criar" }).click();
  await dialog().getByRole("button", { name: "Ficha de treino" }).waitFor();
  await closeModal(a);
  step("o + cria ficha de qualquer tela e, em Treinos, mostra essa opção primeiro");

  // ---------- compartilhar ----------
  const couple = randomUUID();
  await rows("insert into spaces (id, kind, name, owner_id) values ($1,'couple','Casal',$2)", [couple, A.id]);
  await rows("insert into space_members (space_id, user_id, display_name, role) values ($1,$2,'Teste Treino B','member')", [couple, B.id]);
  const b = await signedIn(B);
  await b.goto(`${APP}/treinos`);
  await b.getByText("Nenhuma ficha ainda", { exact: false }).waitFor();
  await a.goto(sheetUrl);
  await main.getByRole("button", { name: "Editar ficha" }).click();
  await dialog().getByLabel("Quem vê").selectOption({ label: "Casal" });
  await dialog().getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(a, 0);
  await main.getByText("Compartilhada com Casal").waitFor();
  await b.reload();
  const bMain = b.getByRole("main");
  await bMain.getByRole("heading", { name: "Compartilhadas com você" }).waitFor();
  await bMain.getByRole("link", { name: /Treino A.*Casal · de Teste Treino A/ }).click();
  await b.waitForURL(sheetUrl);
  for (const gone of ["Adicionar exercício", "Editar ficha"]) {
    check((await bMain.getByRole("button", { name: gone }).count()) === 0, "quem recebe não tem: " + gone);
  }
  const seen = await openRow(bMain, b, "Supino reto com barra");
  check((await seen.getByRole("button", { name: /^(Editar|Subir|Descer|Tirar)/ }).count()) === 0, "só leitura");
  await closeModal(b);
  await shot("treinos-compartilhada", b);
  await bMain.getByRole("button", { name: "Copiar para as minhas fichas" }).click();
  await b.waitForURL((url) => url.href !== sheetUrl && url.pathname.startsWith("/treinos/fichas/"));
  await bMain.getByText("Só você", { exact: true }).waitFor();
  await bMain.getByRole("button", { name: "Adicionar exercício" }).waitFor();
  const copies = await rows("select * from workout_plans where owner_id=$1", [B.id]);
  check(copies.length === 1 && copies[0].entries.length === 3, "cópia completa");
  step("compartilhada, a outra pessoa vê sem mudar e copia para as próprias fichas");

  await a.goto(sheetUrl);
  await main.getByRole("button", { name: "Editar ficha" }).click();
  await dialog().getByLabel("Quem vê").selectOption({ label: "Só você" });
  await dialog().getByRole("button", { name: "Salvar" }).click();
  await dialogsLeft(a, 0);
  await b.goto(sheetUrl);
  await b.waitForURL(`${APP}/treinos`);
  check((await bMain.getByRole("heading", { name: "Compartilhadas com você" }).count()) === 0, "deixou de ver");
  await bMain.getByRole("link", { name: /^Treino A/ }).waitFor();
  step("voltando a ser só sua, some para a outra pessoa, e a cópia dela fica");

  // ---------- dados, computador e Hoje ----------
  const exported = await a.evaluate(async () => (await fetch("/api/export")).json());
  check(exported.workout_plans.length === 2 && Array.isArray(exported.custom_exercises), "exportação");
  await a.goto(`${APP}/configuracoes/hoje`);
  await main.getByLabel("Treinos", { exact: true }).uncheck();
  await main.getByRole("button", { name: "Salvar escolhas" }).click();
  await main.getByText("Escolhas salvas.").waitFor();
  await a.goto(`${APP}/hoje`);
  await a.getByRole("heading", { name: "Tarefas de hoje" }).waitFor();
  await until(async () => (await main.getByRole("link", { name: /^Treinos/ }).count()) === 0, "atalho escondido");
  step("as fichas saem na cópia dos dados, e o atalho de Hoje pode ser escondido");

  await a.setViewportSize({ width: 1280, height: 860 });
  await a.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Treinos" }).click();
  await a.waitForURL(`${APP}/treinos`);
  await shot("treinos-computador");
  await main.getByRole("link", { name: /^Treino B/ }).click();
  await a.waitForURL(/\/treinos\/fichas\//);
  await historySettled(a);
  await main.getByRole("button", { name: "Excluir a ficha Treino B" }).click();
  await a.waitForURL(`${APP}/treinos`);
  await until(async () => (await plans()).length === 1, "excluída");
  await until(async () => (await main.getByRole("link", { name: /^Treino B/ }).count()) === 0, "fora da lista");
  step("no computador, Treinos fica no menu; excluir a ficha volta para a lista");
});
