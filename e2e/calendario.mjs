// Calendário externo: baixar o .ics e importar compromissos de um arquivo.
import { randomUUID } from "node:crypto";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, run, step, until } from "./harness.mjs";

const day = (n) => new Date(Date.now() - 3 * 3600e3 + n * 86_400_000).toISOString().slice(0, 10);

await run(3179, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Calendário");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [A.id]))[0].id;
  const add = (kind, title, data, due) =>
    rows("insert into items (id, space_id, owner_id, kind, visibility, title, data, due_at) values ($1,$2,$3,$4,'private',$5,$6,$7)",
      [randomUUID(), personal, A.id, kind, title, JSON.stringify(data), due]);
  const at = (n, time = "12:00") => `${day(n)}T${time}:00-03:00`;
  await add("task", "Dentista, 3º andar", { time: "09:30" }, at(2, "09:30"));
  await add("task", "Pagar o condomínio", {}, at(3));
  await add("task", "Regar as plantas", { repeat: "weekly", weekdays: [1, 3], every: 2 }, at(1));
  await add("task", "Sem data", {}, null);
  await add("bill", "Internet", { amount_cents: 12990 }, at(5));

  // ---------- exportar ----------
  const response = await a.request.get(`${APP}/api/calendar`);
  check(response.ok(), "exporta: " + response.status());
  check((response.headers()["content-type"] ?? "").startsWith("text/calendar"), "tipo certo");
  check((response.headers()["content-disposition"] ?? "").includes(".ics"), "baixa como arquivo");
  const ics = await response.text();
  check(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"), "calendário completo");
  check(ics.includes("SUMMARY:Dentista\\, 3º andar"), "título escapado");
  check(ics.includes("SUMMARY:Conta: Internet"), "a conta entra");
  check(!ics.includes("129") && !ics.includes("Sem data"), "sem valores e sem item sem data");
  check(/RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE/.test(ics), "a repetição vira RRULE");
  check(ics.includes(`DTSTART;VALUE=DATE:${day(3).replaceAll("-", "")}`), "dia inteiro sem horário");
  check(ics.includes("DTSTART:") && /DTSTART:\d{8}T123000Z/.test(ics), "com horário, em UTC (9h30 em São Paulo)");
  const anon = await (await import("playwright-core")).request.newContext();
  check((await anon.get(`${APP}/api/calendar`, { maxRedirects: 0 })).status() !== 200, "sem entrar, não baixa");
  step("o .ics leva tarefas e contas em aberto, sem valores");

  // ---------- importar ----------
  const file = join(mkdtempSync(join(tmpdir(), "aurevo-ics-")), "agenda.ics");
  const d = (n) => day(n).replaceAll("-", "");
  writeFileSync(file, [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    `BEGIN:VEVENT\r\nUID:1\r\nDTSTART;VALUE=DATE:${d(4)}\r\nSUMMARY:Aniversário da Bia\r\nEND:VEVENT`,
    `BEGIN:VEVENT\r\nUID:2\r\nDTSTART:${d(6)}T140000\r\nSUMMARY:Reunião\\, geral\r\nEND:VEVENT`,
    `BEGIN:VEVENT\r\nUID:3\r\nDTSTART;VALUE=DATE:${d(-10)}\r\nSUMMARY:Evento que já passou\r\nEND:VEVENT`,
    `BEGIN:VEVENT\r\nUID:4\r\nDTSTART;VALUE=DATE:${d(-30)}\r\nRRULE:FREQ=DAILY\r\nSUMMARY:Alongar\r\nEND:VEVENT`,
    `BEGIN:VEVENT\r\nUID:5\r\nDTSTART;VALUE=DATE:${d(7)}\r\nRRULE:FREQ=MONTHLY;BYDAY=2MO\r\nSUMMARY:Reunião do mês\r\nEND:VEVENT`,
    `BEGIN:VEVENT\r\nUID:6\r\nDTSTART;VALUE=DATE:${d(3)}\r\nSUMMARY:Pagar o condomínio\r\nEND:VEVENT`,
    "END:VCALENDAR", "",
  ].join("\r\n"));
  await a.goto(`${APP}/agenda`);
  await a.getByRole("link", { name: "Importar de outro calendário" }).click();
  await a.waitForURL(`${APP}/agenda/importar`);
  await a.getByLabel("Arquivo do calendário").setInputFiles(file);
  await a.getByRole("heading", { name: "6 compromissos encontrados" }).waitFor();
  await a.getByText("· já passou").waitFor();
  await a.getByText("· já existe nas suas tarefas").waitFor();
  await a.getByText("entra só uma vez").waitFor();
  const boxes = a.getByRole("listitem").getByRole("checkbox");
  check((await boxes.count()) === 6, "uma caixa por compromisso");
  // O passado e o repetido que já existe começam sem marca: 4 de 6 ficam marcados.
  await a.getByRole("button", { name: "Importar 4 compromissos" }).waitFor();
  await a.getByRole("button", { name: "Importar 4 compromissos" }).click();
  await a.waitForURL(`${APP}/agenda`);
  const tasks = () => rows("select title, data, due_at from items where owner_id=$1 and kind='task' and deleted_at is null and title in ('Aniversário da Bia','Reunião, geral','Alongar','Reunião do mês','Evento que já passou') order by title", [A.id]);
  await until(async () => (await tasks()).length === 4, "quatro tarefas importadas");
  const made = await tasks();
  const byTitle = Object.fromEntries(made.map((t) => [t.title, t]));
  check(byTitle["Reunião, geral"].data.time === "14:00", "o horário entra");
  check(byTitle["Alongar"].data.repeat === "daily", "a repetição simples entra");
  check(new Date(new Date(byTitle["Alongar"].due_at).getTime() - 3 * 3600e3).toISOString().slice(0, 10) === day(0), "repetida que já começou parte de hoje");
  check(byTitle["Reunião do mês"].data.repeat === undefined, "a repetição que não existe entra uma vez só");
  check(!byTitle["Evento que já passou"], "o passado não entra");
  const count = (await rows("select count(*)::int n from items where owner_id=$1 and title='Pagar o condomínio' and deleted_at is null", [A.id]))[0].n;
  check(count === 1, "o que já existia não duplica");
  step("importar mostra o que entra, evita duplicar e traduz as repetições simples");
});
