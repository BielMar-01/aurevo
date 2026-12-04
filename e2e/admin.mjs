// Painel de administração: só leitura, só para administradores, sem conteúdo pessoal.
import { randomUUID } from "node:crypto";
import { check, run, SHOTS, step } from "./harness.mjs";
import { enrollTotp, verifyTotp } from "./totp.mjs";

await run(3169, async ({ APP, rows, createUser, signedIn, device, submitLogin }) => {
  const ADM = await createUser("Teste Admin");
  const USER = await createUser("Teste Comum");
  await rows("insert into admins (user_id, level) values ($1, 'owner')", [ADM.id]);
  // Conteúdo que o painel não pode mostrar.
  const personal = (await rows("select id from spaces where owner_id=$1 and kind='personal'", [USER.id]))[0].id;
  await rows("insert into items (id, space_id, owner_id, kind, visibility, title) values ($1,$2,$3,'task','private','SEGREDO-DO-USUARIO')", [randomUUID(), personal, USER.id]);

  // ---------- quem não é administrador ----------
  const anon = await device();
  await anon.goto(`${APP}/admin`);
  check(new URL(anon.url()).pathname === "/entrar", "sem conta vai para Entrar: " + anon.url());

  const u = await signedIn(USER);
  for (const path of ["/admin", "/admin/contas", "/admin/planos"]) {
    const response = await u.goto(`${APP}${path}`);
    check(response?.status() === 404, `${path} não existe para quem é comum: ${response?.status()}`);
  }
  await u.goto(`${APP}/configuracoes`);
  await u.getByRole("heading", { name: "Configurações" }).waitFor();
  check((await u.getByRole("link", { name: /Administração/ }).count()) === 0, "sem atalho para quem é comum");
  step("quem não é administrador não vê nem encontra o painel");

  // ---------- administrador ----------
  const a = await signedIn(ADM);
  await a.emulateMedia({ reducedMotion: "reduce" });
  // Sem a verificação em duas etapas, o painel manda ligá-la.
  await a.goto(`${APP}/admin`);
  await a.waitForURL((url) => url.pathname === "/configuracoes/seguranca" && url.search === "?para=admin");
  await a.getByText("ligue a verificação em duas etapas", { exact: false }).waitFor();
  const secret = await enrollTotp(a, APP);
  step("o administrador precisa ligar as duas etapas antes de abrir o painel");
  // Uma sessão nova, só com a senha, não abre o painel: pede o código.
  const fresh = await device();
  await fresh.goto(`${APP}/entrar`);
  await submitLogin(fresh, ADM);
  await fresh.waitForURL((url) => url.pathname === "/verificar");
  await fresh.goto(`${APP}/admin`);
  await fresh.waitForURL((url) => url.pathname === "/verificar");
  await verifyTotp(fresh, secret);
  await fresh.goto(`${APP}/admin`);
  await fresh.getByRole("heading", { level: 1, name: "Visão geral" }).waitFor();
  step("sessão só com senha pede o código; com o código, abre");
  await a.goto(`${APP}/configuracoes`);
  await a.getByRole("link", { name: /Administração/ }).click();
  await a.waitForURL(`${APP}/admin`);
  await a.getByRole("heading", { level: 1, name: "Visão geral" }).waitFor();
  check((await a.locator('meta[name="robots"]').getAttribute("content")).includes("noindex"), "fora das buscas");
  await a.getByText("Só leitura", { exact: false }).waitFor();
  const total = Number((await rows("select count(*)::int n from profiles"))[0].n);
  const figure = a.locator("div.card", { has: a.getByText("Contas", { exact: true }) }).first();
  check(Number((await figure.locator("p").nth(1).innerText()).trim()) === total, "o total de contas confere com o banco");
  await a.getByRole("region", { name: "Contas por plano" }).getByText("Grátis", { exact: true }).waitFor();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/admin-visao.png`, fullPage: true });
  step("o administrador chega pelo atalho e vê os números");

  // ---------- contas ----------
  await a.getByRole("navigation", { name: "Administração" }).getByRole("link", { name: "Contas" }).click();
  await a.waitForURL(`${APP}/admin/contas`);
  await a.getByRole("list", { name: "Contas" }).waitFor();
  await a.getByLabel("Buscar por e-mail ou nome").fill(USER.email);
  await a.getByRole("button", { name: "Buscar" }).click();
  await a.waitForURL(/q=/);
  const card = a.getByRole("list", { name: "Contas" }).getByRole("listitem");
  check((await card.count()) === 1, "a busca acha uma conta");
  await card.getByText(USER.email).waitFor();
  await card.getByRole("heading", { name: "Teste Comum" }).waitFor();
  await card.getByText("Grátis · Ativa").waitFor();
  const text = await a.locator("main").innerText();
  check(!text.includes("SEGREDO"), "nenhum conteúdo pessoal no painel");
  await a.getByLabel("Buscar por e-mail ou nome").fill("%");
  await a.getByRole("button", { name: "Buscar" }).click();
  await a.getByText("Nenhuma conta encontrada.").waitFor();
  if (SHOTS) {
    await a.getByLabel("Buscar por e-mail ou nome").fill("teste");
    await a.getByRole("button", { name: "Buscar" }).click();
    await a.getByRole("list", { name: "Contas" }).waitFor();
    await a.screenshot({ path: `${SHOTS}/admin-contas.png`, fullPage: true });
  }
  check((await rows("select count(*)::int n from admin_log where admin_id=$1 and action='list_accounts'", [ADM.id]))[0].n >= 2, "as consultas ficam registradas");
  step("a busca de contas mostra só metadados e curinga é texto comum");

  // ---------- falhas do aplicativo ----------
  await rows("insert into app_errors (user_id, source, screen, message, detail) values ($1,'screen','/hoje','Falha de teste do painel','DETALHE-SECRETO')", [USER.id]);
  await a.goto(`${APP}/admin/falhas`);
  const failure = a.getByRole("list", { name: "Falhas" }).getByRole("listitem").filter({ hasText: "Falha de teste do painel" });
  await failure.waitFor();
  const failureText = await a.locator("main").innerText();
  check(!failureText.includes("DETALHE-SECRETO") && !failureText.includes("Teste Comum") && !failureText.includes(USER.email), "falhas sem detalhe técnico nem quem foi");
  await a.goto(`${APP}/admin`);
  check(Number((await a.locator("div.card", { has: a.getByText("Falhas em 24 horas") }).locator("p").nth(1).innerText()).trim()) >= 1, "a visão geral conta as falhas");
  step("as falhas aparecem agrupadas, sem dados pessoais");

  // ---------- planos e celular ----------
  await a.goto(`${APP}/admin/planos`);
  await a.getByRole("list", { name: "Planos" }).getByRole("heading", { name: "Grátis" }).waitFor();
  await a.setViewportSize({ width: 360, height: 780 });
  for (const path of ["/admin", "/admin/contas", "/admin/planos", "/admin/falhas"]) {
    await a.goto(`${APP}${path}`);
    check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 360, `${path} cabe em 360 px`);
  }
  step("os planos aparecem e o painel cabe no celular");
});
