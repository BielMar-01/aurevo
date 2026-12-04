// Bloco J: a área pública de apresentação, sem conta e sem termo técnico.
import { check, run, SHOTS, step } from "./harness.mjs";

/** Palavras que não podem aparecer nas páginas públicas (veja docs/product/area-publica.md). */
const FORBIDDEN = [
  /offline/i, /sincroniz/i, /\bpush\b/i, /\bpwa\b/i, /\blogin\b/i, /dashboard/i, /\bapi\b/i, /banco de dados/i,
  /servidor/i, /nuvem/i, /criptograf/i, /\btoken\b/i, /\brls\b/i, /\bcsv\b/i, /\bofx\b/i, /\bhiit\b/i, /\bemom\b/i,
  /\bamrap\b/i, /\bstreak\b/i, /\bapp\b/i, /supabase/i, /\bjson\b/i,
];
const AREAS = ["tarefas", "habitos", "dinheiro", "treinos", "agenda", "casal-e-familia", "grupos"];
const PAGES = ["/", "/o-que-faz", ...AREAS.map((a) => `/o-que-faz/${a}`), "/para-quem-e", "/planos", "/perguntas", "/baixar"];

await run(3168, async ({ APP, createUser, device, signedIn }) => {
  const page = await device();
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const path of PAGES) {
    const response = await page.goto(`${APP}${path}`);
    check(response?.status() === 200, `${path} responde: ${response?.status()}`);
    check(new URL(page.url()).pathname === path, `${path} abre sem conta: ${page.url()}`);
    await page.getByRole("heading", { level: 1 }).waitFor();
    const title = await page.title();
    check(title.length > 8 && title.includes("Aurevo"), `${path} título: ${title}`);
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    check((description ?? "").length > 40, `${path} descrição`);
    const canonical = new URL(await page.locator('link[rel="canonical"]').getAttribute("href"));
    check(canonical.pathname === path, `${path} canônico: ${canonical.pathname}`);
    check((await page.getByRole("link", { name: "Criar conta" }).count()) >= 1, `${path} leva ao cadastro`);
    check((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, `${path} cabe em 390 px`);
    const text = await page.locator("body").innerText();
    for (const word of FORBIDDEN) check(!word.test(text), `${path} usa termo técnico: ${word}`);
  }
  step("as 12 páginas públicas abrem sem conta, com título, descrição, canônico e sem termo técnico");

  // ---------- menu e navegação ----------
  await page.goto(`${APP}/`);
  const nav = page.getByRole("navigation", { name: "Páginas do Aurevo" });
  for (const label of ["O que faz", "Para quem é", "Planos", "Perguntas"]) await nav.getByRole("link", { name: label }).waitFor();
  await nav.getByRole("link", { name: "O que faz" }).click();
  await page.waitForURL(`${APP}/o-que-faz`);
  await page.getByRole("link", { name: /Hábitos e metas/ }).first().click();
  await page.waitForURL(`${APP}/o-que-faz/habitos`);
  await page.getByRole("heading", { level: 1 }).waitFor();
  check((await page.getByRole("list").first().count()) >= 1, "a área tem pontos");
  await page.getByRole("link", { name: "Para quem é" }).first().click();
  await page.waitForURL(`${APP}/para-quem-e`);
  for (const name of ["Casais", "Quem treina", "Famílias com crianças"]) {
    await page.getByRole("heading", { name }).waitFor();
  }
  await page.getByRole("link", { name: "Criar conta" }).first().click();
  await page.waitForURL(`${APP}/cadastrar`);
  step("o menu leva de uma página à outra e ao cadastro");

  // ---------- capturas reais e perguntas ----------
  await page.goto(`${APP}/o-que-faz/dinheiro`);
  const shot = page.getByRole("img", { name: /Tela de Dinheiro/ });
  await shot.waitFor();
  check((await shot.evaluate((img) => img.complete && img.naturalWidth > 0)) === true, "a captura de tela carrega");
  await page.goto(`${APP}/perguntas`);
  const first = page.locator("details").first();
  await first.locator("summary").click();
  check((await first.getAttribute("open")) !== null, "a pergunta abre");
  check((await page.locator("details").count()) >= 8, "há perguntas");
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  check(ld["@type"] === "FAQPage" && ld.mainEntity.length >= 8, "dados estruturados das perguntas");
  step("as áreas mostram capturas reais e as perguntas abrem");

  // ---------- área desconhecida e planos sem preço ----------
  const missing = await page.goto(`${APP}/o-que-faz/nao-existe`);
  check(missing?.status() === 404, "área desconhecida: " + missing?.status());
  await page.goto(`${APP}/planos`);
  check(!/R\$|\d+,\d{2}|\/mês/.test(await page.locator("main").innerText()), "Planos não traz preço");
  step("área desconhecida dá 404 e a página de Planos não tem preço");

  // ---------- buscadores ----------
  const robots = await (await fetch(`${APP}/robots.txt`)).text();
  for (const allowed of ["/o-que-faz", "/para-quem-e", "/planos", "/perguntas", "/cadastrar"]) check(robots.includes(`Allow: ${allowed}`), `robots libera ${allowed}`);
  const sitemap = await (await fetch(`${APP}/sitemap.xml`)).text();
  for (const path of PAGES.filter((p) => p !== "/")) check(sitemap.includes(`${path}</loc>`), `sitemap lista ${path}`);
  check(!sitemap.includes("/hoje") && !sitemap.includes("/entrar"), "sitemap sem telas do aplicativo");
  step("robots e mapa do site listam só as páginas públicas");

  // ---------- fotos ----------
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const path of ["/", "/o-que-faz/dinheiro", "/para-quem-e", "/planos"]) {
    await page.goto(`${APP}${path}`);
    check((await page.evaluate(() => document.documentElement.scrollWidth)) <= 1280, `${path} cabe no computador`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/publico${path.replaceAll("/", "-")}.png`, fullPage: true });
  }
  step("as páginas cabem no computador");

  // ---------- quem já tem conta ----------
  const A = await createUser("Teste Público");
  const a = await signedIn(A);
  await a.goto(`${APP}/o-que-faz/grupos`);
  check(new URL(a.url()).pathname === "/o-que-faz/grupos", "quem tem conta também lê a apresentação");
  await a.goto(`${APP}/`);
  await a.waitForURL(`${APP}/hoje`);
  step("quem tem conta lê as páginas e a raiz leva a Hoje");
});
