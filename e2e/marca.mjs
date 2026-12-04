// Bloco F: apresentação pública, SEO, ícones e o caminho de redefinição de senha.
import { randomBytes } from "node:crypto";
import { check, run, SHOTS, step, until } from "./harness.mjs";

await run(3164, async ({ APP, rows, createUser, device, submitLogin }) => {
  let n = 0;
  const at = (page, expected) => until(async () => (typeof expected === "string" ? page.url() === expected : expected.test(page.url())), `#${++n} URL esperada ${expected}, está em ${page.url()}`);
  const get = async (path, init) => fetch(`${APP}${path}`, { redirect: "manual", ...init });

  // ---------- apresentação pública ----------
  const anon = await device();
  await anon.goto(`${APP}/`);
  check(new URL(anon.url()).pathname === "/", "a raiz abre sem conta: " + anon.url());
  await anon.getByRole("heading", { level: 1 }).waitFor();
  check((await anon.title()).startsWith("Aurevo"), "título: " + (await anon.title()));
  await anon.getByRole("link", { name: "Criar conta" }).first().waitFor();
  check((await anon.evaluate(() => document.documentElement.scrollWidth)) <= 390, "cabe em 390 px");
  const meta = (sel) => anon.locator(sel).first().getAttribute("content");
  check((await meta('meta[name="description"]'))?.includes("Tarefas"), "descrição");
  check((await meta('meta[property="og:image"]'))?.endsWith("/og-aurevo.png"), "og:image");
  check((await meta('meta[name="twitter:card"]')) === "summary_large_image", "twitter card");
  check((await meta('meta[property="og:locale"]')) === "pt_BR", "locale");
  const canonical = new URL(await anon.locator('link[rel="canonical"]').getAttribute("href"));
  check(canonical.pathname === "/", "canônico: " + canonical.href);
  const ld = JSON.parse(await anon.locator('script[type="application/ld+json"]').textContent());
  check(ld["@type"] === "WebApplication" && ld.inLanguage === "pt-BR", "dados estruturados");
  if (SHOTS) await anon.screenshot({ path: `${SHOTS}/landing.png`, fullPage: true });
  await anon.setViewportSize({ width: 1280, height: 800 });
  check((await anon.evaluate(() => document.documentElement.scrollWidth)) <= 1280, "cabe no computador");
  if (SHOTS) await anon.screenshot({ path: `${SHOTS}/landing-desktop.png` });
  await anon.getByRole("link", { name: "Criar conta" }).first().click();
  await anon.waitForURL(`${APP}/cadastrar`);
  await anon.goto(`${APP}/hoje`);
  await anon.waitForURL(`${APP}/entrar`);
  step("a apresentação é pública, completa para buscadores e leva ao cadastro; o app continua fechado");

  // ---------- arquivos de SEO e ícones ----------
  const robots = await (await get("/robots.txt")).text();
  check(/Disallow: \//.test(robots) && /Allow: \/cadastrar/.test(robots) && /Sitemap: .*\/sitemap\.xml/.test(robots), "robots: " + robots);
  const sitemap = await (await get("/sitemap.xml")).text();
  check(sitemap.includes("<loc>") && sitemap.includes("/cadastrar") && !sitemap.includes("/hoje"), "sitemap");
  const manifest = await (await get("/manifest.webmanifest")).json();
  check(manifest.lang === "pt-BR" && manifest.shortcuts.length >= 3 && manifest.icons.some((i) => i.purpose === "maskable"), "manifesto");
  for (const path of ["/favicon.ico", "/icon.svg", "/apple-icon.png", "/icons/app-icon-192.png", "/icons/app-icon-512.png", "/icons/app-icon-maskable-512.png", "/og-aurevo.png"]) {
    const res = await get(path);
    const size = (await res.arrayBuffer()).byteLength;
    check(res.status === 200 && size > 100, `${path}: ${res.status} ${size}`);
  }
  step("robots, sitemap, manifesto e todos os ícones respondem");

  // ---------- app fechado a buscadores ----------
  const A = await createUser("Teste Marca");
  const a = await device();
  await a.goto(`${APP}/entrar`);
  check((await a.locator('meta[name="robots"]').getAttribute("content")).includes("noindex"), "entrar fora das buscas");
  await submitLogin(a, A);
  await a.waitForURL(`${APP}/hoje`);
  check((await a.locator('meta[name="robots"]').getAttribute("content")).includes("noindex"), "o app fora das buscas");
  await a.goto(`${APP}/`);
  await a.waitForURL(`${APP}/hoje`);
  step("quem tem sessão vai da raiz direto para Hoje");

  // ---------- esqueci minha senha ----------
  const out = await device();
  await out.goto(`${APP}/entrar`);
  await out.getByRole("link", { name: "Esqueci minha senha" }).click();
  await at(out, `${APP}/esqueci-senha`);
  await out.getByLabel("E-mail").fill("isso-nao-e-email");
  await out.getByRole("button", { name: "Enviar o link" }).click();
  // O navegador barra e-mail inválido antes do envio.
  check(new URL(out.url()).pathname === "/esqueci-senha", "e-mail inválido não avança");
  await out.getByLabel("E-mail").fill(`teste-e2e-${randomBytes(4).toString("hex")}@example.com`);
  await out.getByRole("button", { name: "Enviar o link" }).click();
  await out.getByText("Se esse e-mail tiver conta", { exact: false }).waitFor();
  step("o pedido responde igual para e-mail sem conta");

  // ---------- confirmar: links ruins ----------
  await out.goto(`${APP}/confirmar`);
  await out.getByRole("heading", { name: "Link incompleto" }).waitFor();
  await out.goto(`${APP}/confirmar?token_hash=abcdefghijk&type=hacker`);
  await out.getByRole("heading", { name: "Link incompleto" }).waitFor();
  await out.goto(`${APP}/confirmar?token_hash=tokeninvalido123&type=recovery`);
  await out.getByRole("heading", { name: "Criar uma senha nova" }).waitFor();
  await out.getByRole("button", { name: "Escolher a senha nova" }).click();
  await at(out, /\/entrar\?aviso=link-invalido/);
  await out.goto(`${APP}/redefinir-senha`);
  await at(out, `${APP}/entrar`);
  step("link incompleto, tipo desconhecido e código inválido não abrem a troca de senha");

  // ---------- redefinição de ponta a ponta ----------
  // Sem o e-mail real, grava no usuário o código que o Supabase gravaria e usa-o como o link usaria.
  const hash = randomBytes(24).toString("hex");
  await rows("insert into auth.one_time_tokens (id, user_id, token_type, token_hash, relates_to, expires_at) values (gen_random_uuid(), $1, 'recovery_token', $2, $3, now() + interval '1 hour')", [A.id, hash, A.email]);
  await rows("update auth.users set recovery_sent_at = now() where id = $1", [A.id]);
  const r = await device();
  await r.goto(`${APP}/confirmar?token_hash=${hash}&type=recovery`);
  await r.getByRole("heading", { name: "Criar uma senha nova" }).waitFor();
  // Abrir a página não gasta o código.
  const still = await rows("select 1 from auth.one_time_tokens where token_hash=$1", [hash]);
  check(still.length === 1, "abrir a página não gasta o código");
  await r.getByRole("button", { name: "Escolher a senha nova" }).click();
  await at(r, `${APP}/redefinir-senha`);
  await r.getByRole("heading", { name: "Escolha uma senha nova" }).waitFor();
  const fresh = `Nova1!${randomBytes(9).toString("base64url")}`;
  await r.getByLabel("Senha nova").fill("fraca");
  await r.getByLabel("Repita a senha").fill("fraca");
  await r.getByRole("button", { name: "Salvar a senha nova" }).click();
  await r.getByRole("alert").getByText("não cumpre", { exact: false }).waitFor();
  await r.getByLabel("Senha nova").fill(fresh);
  await r.getByLabel("Repita a senha").fill(fresh + "x");
  await r.getByRole("button", { name: "Salvar a senha nova" }).click();
  await r.getByRole("alert").getByText("não são iguais", { exact: false }).waitFor();
  await r.getByLabel("Repita a senha").fill(fresh);
  await r.getByRole("button", { name: "Salvar a senha nova" }).click();
  await at(r, `${APP}/hoje`);
  step("o link gasta o código só no botão e a senha nova exige as regras");

  // O mesmo link não vale duas vezes; a senha antiga deixa de valer; a nova entra.
  const again = await device();
  await again.goto(`${APP}/confirmar?token_hash=${hash}&type=recovery`);
  await again.getByRole("button", { name: "Escolher a senha nova" }).click();
  await at(again, /\/entrar\?aviso=link-invalido/);
  const old = await device();
  await old.goto(`${APP}/entrar`);
  await submitLogin(old, A);
  await old.getByRole("alert").waitFor();
  check(new URL(old.url()).pathname === "/entrar", "a senha antiga não entra mais");
  await old.goto(`${APP}/entrar`);
  await old.getByLabel("E-mail").fill(A.email);
  await old.getByLabel("Senha", { exact: true }).fill(fresh);
  await old.getByRole("button", { name: "Entrar" }).click();
  await at(old, `${APP}/hoje`);
  await until(async () => true, "ok");
  step("o link vale uma vez, a senha antiga caiu e a nova entra");
});
