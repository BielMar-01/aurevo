// Links secretos: lista de compras sem conta e assinatura do calendário. Criar, abrir sem conta, marcar, desligar.
import { createHash } from "node:crypto";
import { check, run, step, until } from "./harness.mjs";

await run(3183, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Links");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const space = (await rows("select id from spaces where kind='personal' and owner_id=$1", [A.id]))[0].id;
  for (const title of ["Leite", "Pão"]) {
    await rows("insert into items (space_id, owner_id, kind, visibility, title, data) values ($1,$2,'list_item','private',$3,'{\"list\":\"market\",\"quantity\":\"2\"}')", [space, A.id, title]);
  }
  await rows("insert into items (space_id, owner_id, kind, title, due_at) values ($1,$2,'task','Dentista', now() + interval '3 days')", [space, A.id]);
  const stranger = await a.context().browser().newContext();
  const anon = await stranger.newPage();
  const links = () => rows("select * from list_links where owner_id=$1 order by created_at", [A.id]);

  async function newLink(edit) {
    await a.goto(`${APP}/listas/compartilhar`);
    const form = a.getByRole("region", { name: "Novo link" });
    await form.getByLabel("Qual lista").selectOption({ label: "Mercado (Pessoal)" });
    if (edit) await form.getByLabel(/pode marcar o que já comprou/).check();
    await form.getByRole("button", { name: "Criar o link" }).click();
    const box = form.getByLabel("Endereço do link");
    await box.waitFor();
    return await box.inputValue();
  }

  const readOnly = await newLink(false);
  check(/\/l\/[A-Za-z0-9_-]{43}$/.test(readOnly), "o endereço tem 43 caracteres aleatórios: " + readOnly);
  const token = readOnly.split("/").pop();
  const stored = (await links())[0];
  check(stored.token_hash === createHash("sha256").update(token).digest("hex") && !JSON.stringify(stored).includes(token), "o banco guarda só o hash");
  step("o link é criado com 256 bits e só o hash vai para o banco");

  const response = await anon.goto(readOnly);
  check(response.headers()["referrer-policy"] === "no-referrer", "referrer: " + response.headers()["referrer-policy"]);
  check(/noindex/.test(response.headers()["x-robots-tag"] ?? ""), "noindex");
  await anon.getByRole("heading", { name: "Mercado" }).waitFor();
  await anon.getByText("Leite").waitFor();
  await anon.getByText("Pão").waitFor();
  check((await anon.getByRole("checkbox").count()) === 0, "link só de leitura não tem caixas");
  check((await anon.getByText("Dentista").count()) === 0, "só aquela lista aparece");
  step("quem abre sem conta vê só a lista, sem caixas de marcar");

  const editable = await newLink(true);
  await anon.goto(editable);
  await anon.getByRole("checkbox").first().check();
  await until(async () => (await rows("select 1 from items where owner_id=$1 and kind='list_item' and done_at is not null", [A.id])).length === 1, "item marcado pelo link");
  step("o link com permissão marca o item como comprado");

  // Desligar fecha na hora.
  await a.goto(`${APP}/listas/compartilhar`);
  await a.getByRole("button", { name: /Desligar o link de Mercado/ }).first().click();
  await until(async () => (await rows("select 1 from list_links where owner_id=$1 and revoked_at is not null", [A.id])).length === 1, "um link desligado");
  const closed = (await links()).find((l) => l.revoked_at);
  const closedUrl = closed.can_edit ? editable : readOnly;
  await anon.goto(closedUrl);
  await anon.getByText("Este link não funciona mais").waitFor();
  await anon.goto(`${APP}/l/${"x".repeat(43)}`);
  await anon.getByText("Este link não funciona mais").waitFor();
  await anon.goto(`${APP}/l/curto`);
  await anon.getByText("Este link não funciona mais").waitFor();
  step("link desligado, inventado ou mal formado mostra a mesma mensagem");

  // Calendário.
  await a.goto(`${APP}/agenda/assinar`);
  await a.getByRole("button", { name: "Criar o endereço de assinatura" }).click();
  const feed = await a.getByLabel("Endereço do link").inputValue();
  check(/\/api\/calendario\/[A-Za-z0-9_-]{43}\.ics$/.test(feed), "endereço do calendário: " + feed);
  const ics = await stranger.request.get(feed);
  check(ics.ok() && (ics.headers()["content-type"] ?? "").startsWith("text/calendar"), "o calendário abre sem conta: " + ics.status());
  const text = await ics.text();
  check(text.includes("BEGIN:VCALENDAR") && text.includes("Dentista"), "traz as tarefas com data");
  check(!text.includes("Leite"), "não traz itens de lista");
  step("a assinatura entrega o .ics sem conta, só com o que é da pessoa");

  await a.reload();
  await a.getByRole("button", { name: /Desligar a assinatura/ }).click();
  await until(async () => (await rows("select 1 from calendar_feeds where owner_id=$1 and revoked_at is not null", [A.id])).length === 1, "assinatura desligada");
  check((await stranger.request.get(feed)).status() === 404, "assinatura desligada devolve 404");
  check((await stranger.request.get(`${APP}/api/calendario/${"y".repeat(43)}.ics`)).status() === 404, "token inventado devolve 404");
  step("desligar a assinatura fecha na hora");
  await stranger.close();
});
