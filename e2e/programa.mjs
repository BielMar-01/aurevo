// Programa de treino: criar, ver a semana, a ficha do dia, a adesão, isolar entre contas e excluir.
import { check, run, step, until } from "./harness.mjs";

await run(3181, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Programa");
  const B = await createUser("Teste Programa Outra");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const space = (await rows("select id from spaces where kind='personal' and owner_id=$1", [A.id]))[0].id;
  const planA = (await rows("insert into workout_plans (space_id, owner_id, name) values ($1,$2,'Peito e tríceps') returning id", [space, A.id]))[0].id;
  const planB = (await rows("insert into workout_plans (space_id, owner_id, name) values ($1,$2,'Costas e bíceps') returning id", [space, A.id]))[0].id;
  const programs = () => rows("select * from workout_programs where owner_id=$1", [A.id]);
  const day = (n) => new Date(Date.now() - 3 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay();

  await a.goto(`${APP}/treinos/programa`);
  await a.getByText("Nenhum programa ainda").waitFor();
  const form = a.getByRole("region", { name: "Novo programa" });
  await form.getByLabel("Nome do programa").fill("Força em 4 semanas");
  await form.getByRole("button", { name: "Criar o programa" }).click();
  await form.getByRole("alert").getByText("pelo menos um dia").waitFor();
  check((await programs()).length === 0, "sem nenhum dia não cria");

  // Hoje treina a ficha A; amanhã, a B.
  const labels = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  await form.getByLabel(`Ficha de ${labels[weekday]}`).selectOption(planA);
  await form.getByLabel(`Ficha de ${labels[(weekday + 1) % 7]}`).selectOption(planB);
  await form.getByRole("button", { name: "Criar o programa" }).click();
  await until(async () => (await programs()).length === 1, "programa criado");
  const p = (await programs())[0];
  check(p.weeks === 4 && p.progress_pct === 5 && p.start_day.toISOString?.().slice(0, 10) !== "x", "padrões: 4 semanas, 5%");
  step("criar exige ao menos um dia e guarda as fichas por dia da semana");

  await a.reload();
  const card = a.getByRole("region", { name: "Força em 4 semanas" });
  await card.getByText("Semana 1 de 4").waitFor();
  await card.getByText("a mesma da última vez").waitFor();
  await card.getByRole("link", { name: "Treinar hoje: Peito e tríceps" }).waitFor();
  await card.getByText("Sessões feitas: 0 de 1").waitFor();
  step("a ficha de hoje aparece com o botão de treinar");

  // Um treino feito hoje na ficha certa conta como sessão.
  await rows(
    "insert into workout_logs (id, owner_id, plan_id, name, started_at, finished_at, seconds, exercises) values (gen_random_uuid(), $1, $2, 'Peito e tríceps', now() - interval '30 minutes', now(), 1800, $3::jsonb)",
    [A.id, planA, JSON.stringify([{ id: crypto.randomUUID(), exercise: "flexao", name: "Flexão", muscle: "chest", rest_s: 0, sets: [{ reps: 10 }] }])],
  );
  await a.reload();
  await card.getByText("Sessões feitas: 1 de 1").waitFor();
  step("o treino da ficha certa no dia certo conta como sessão feita");

  const b = await signedIn(B);
  await b.goto(`${APP}/treinos/programa`);
  await b.getByText("Nenhum programa ainda").waitFor();
  check((await b.getByRole("region", { name: "Força em 4 semanas" }).count()) === 0, "outra conta não vê o programa");
  check((await (await a.request.get(`${APP}/api/export`)).text()).includes("workout_programs"), "a exportação traz os programas");

  await card.getByRole("button", { name: "Excluir o programa Força em 4 semanas" }).click();
  await until(async () => (await programs()).length === 0, "programa excluído");
  check((await rows("select 1 from workout_logs where owner_id=$1", [A.id])).length === 1, "os treinos feitos continuam");
  step("excluir o programa mantém os treinos já feitos");
});
