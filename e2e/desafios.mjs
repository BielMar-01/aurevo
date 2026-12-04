// Desafios de grupo: só o dono cria, o andamento vem do que cada pessoa já mostra, sem ranking.
import { randomUUID } from "node:crypto";
import { check, run, step, until } from "./harness.mjs";

const day = (n) => new Date(Date.now() - 3 * 3600e3 + n * 86_400_000).toISOString().slice(0, 10);

await run(3182, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Ana Desafio");
  const B = await createUser("Teste Beto Desafio");
  const a = await signedIn(A);
  const b = await signedIn(B);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const personalOf = async (user) => (await rows("select id from spaces where owner_id=$1 and kind='personal'", [user.id]))[0].id;
  const main = (page) => page.getByRole("main");

  await a.goto(`${APP}/espacos`);
  await a.getByLabel("Nome do novo grupo").fill("Turma do desafio");
  await a.getByRole("button", { name: "Criar grupo" }).click();
  await until(async () => /\/espacos\/grupos\/[0-9a-f-]{36}$/.test(a.url()), "foi para o grupo");
  const groupId = a.url().split("/").pop();
  // Beto entra pelo convite, direto no banco.
  await rows("insert into space_members (space_id, user_id, display_name, role) values ($1,$2,'Teste Beto Desafio','member')", [groupId, B.id]);

  // Ana mostra os treinos; Beto, não. Ana treinou duas vezes.
  await rows("insert into space_shares (space_id, user_id, key, enabled) values ($1,$2,'workouts',true)", [groupId, A.id]);
  const ex = JSON.stringify([{ id: randomUUID(), exercise: "flexao", name: "Flexão", muscle: "chest", rest_s: 0, sets: [{ reps: 10 }] }]);
  for (const hours of [2, 30]) {
    await rows("insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises) values ($1,$2,'T', now() - ($3 || ' hours')::interval, now() - ($3 || ' hours')::interval, 600, $4)", [randomUUID(), A.id, String(hours), ex]);
  }

  await a.goto(`${APP}/espacos/grupos/${groupId}`);
  await a.getByText("Nenhum desafio ainda").waitFor();
  await a.getByText("Criar um desafio").click();
  const create = async (title, target, start, end) => {
    await a.getByLabel("Nome do desafio").fill(title);
    await a.getByLabel("Meta de cada pessoa").fill(String(target));
    await a.getByLabel("Começa em").fill(start);
    await a.getByLabel("Termina em").fill(end);
    await a.getByRole("button", { name: "Criar o desafio" }).click();
  };
  await create("Corrida", 4, day(0), day(90));
  await a.getByRole("alert").getByText("no máximo 60 dias", { exact: false }).waitFor();
  await create("Corrida", 4, day(-5), day(20));
  await until(async () => (await rows("select 1 from group_challenges where space_id=$1", [groupId])).length === 1, "desafio criado");
  step("o dono cria o desafio e o período é limitado a 60 dias");

  await a.reload();
  const card = main(a).getByRole("article", { name: "Corrida", exact: true });
  await card.getByText("Juntos: 2 de 8 treinos").waitFor();
  await card.getByText("2 de 4").waitFor();
  await card.getByText("não compartilha").waitFor();
  check((await card.getByRole("progressbar", { name: "Teste Ana Desafio em Corrida" }).getAttribute("aria-valuenow")) === "50", "Ana em 50%");
  step("o andamento vem do que cada pessoa mostra; quem não mostra aparece sem andamento");

  await b.goto(`${APP}/espacos/grupos/${groupId}`);
  await main(b).getByRole("article", { name: "Corrida", exact: true }).waitFor();
  check((await b.getByText("Criar um desafio").count()) === 0, "só o dono vê o formulário");
  check((await b.getByRole("button", { name: "Apagar Corrida" }).count()) === 0, "só o dono apaga");
  step("quem não é dono vê o desafio, sem poder criar nem apagar");

  await card.getByRole("button", { name: "Apagar Corrida" }).click();
  await until(async () => (await rows("select 1 from group_challenges where space_id=$1", [groupId])).length === 0, "desafio apagado");
});
