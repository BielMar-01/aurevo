// Bloco G: animações, transições e o ajuste "Animações".
import { check, run, step } from "./harness.mjs";

await run(3165, async ({ APP, createUser, signedIn, device }) => {
  const A = await createUser("Teste Animações");
  const a = await signedIn(A);

  /** Nome da animação que um elemento com a classe teria agora. */
  const animationOf = (page, cls) =>
    page.evaluate((c) => {
      const el = document.createElement("div");
      el.className = c;
      document.body.append(el);
      const name = getComputedStyle(el).animationName;
      el.remove();
      return name;
    }, cls);
  const motion = (page) => page.evaluate(() => document.documentElement.dataset.motion);

  // ---------- padrão: automático, com movimento ----------
  await a.goto(`${APP}/configuracoes/aparencia`);
  check((await motion(a)) === "auto", "começa em automático: " + (await motion(a)));
  check((await animationOf(a, "bar-x")) === "grow-x", "barra cresce: " + (await animationOf(a, "bar-x")));
  check((await animationOf(a, "page-in")) === "page-in", "tela entra");
  check((await a.locator(".page-in").count()) >= 1, "as telas do app usam a entrada");
  step("por padrão as animações estão ligadas");

  // ---------- reduzir ----------
  const group = a.getByRole("group", { name: "Animações" });
  await group.getByRole("button", { name: "Reduzidas" }).click();
  check((await motion(a)) === "reduced", "ajuste aplicado na hora");
  check((await animationOf(a, "bar-x")) === "none", "sem animação em reduzidas");
  check((await group.getByRole("button", { name: "Reduzidas" }).getAttribute("aria-pressed")) === "true", "marcado");
  await a.reload();
  check((await motion(a)) === "reduced", "o ajuste fica no aparelho");
  await a.goto(`${APP}/hoje`);
  check((await animationOf(a, "stagger")) !== undefined && (await a.evaluate(() => getComputedStyle(document.querySelector(".page-in")).animationName)) === "none", "navegar não anima");
  step("Reduzidas tira todo o movimento e vale depois de recarregar");

  // ---------- o aparelho pede menos movimento ----------
  await a.goto(`${APP}/configuracoes/aparencia`);
  await group.getByRole("button", { name: "Automático" }).click();
  await a.emulateMedia({ reducedMotion: "reduce" });
  check((await animationOf(a, "bar-x")) === "none", "automático obedece o aparelho");
  await group.getByRole("button", { name: "Ligadas" }).click();
  check((await animationOf(a, "bar-x")) === "grow-x", "Ligadas mantém o movimento mesmo com o pedido do aparelho");
  await a.emulateMedia({ reducedMotion: "no-preference" });
  step("Automático segue o aparelho; Ligadas ignora o pedido dele");

  // ---------- apresentação e entrada de telas ----------
  const anon = await device();
  await anon.goto(`${APP}/`);
  check((await anon.locator(".stagger").count()) >= 1 && (await anon.locator(".reveal").count()) >= 3, "apresentação animada");
  check((await anon.evaluate(() => document.documentElement.scrollWidth)) <= 390, "sem rolagem lateral");
  await anon.emulateMedia({ reducedMotion: "reduce" });
  check((await anon.evaluate(() => getComputedStyle(document.querySelector(".stagger > *")).animationName)) === "none", "apresentação parada com pedido do aparelho");
  step("a apresentação anima e para quando o aparelho pede");

  // ---------- tamanho do texto ----------
  await a.goto(`${APP}/configuracoes/aparencia`);
  const sizes = a.getByRole("group", { name: "Tamanho do texto" });
  const rootPx = () => a.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const bodyPx = () => a.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  check((await rootPx()) === 16, "padrão: 16 px");
  const before = await bodyPx();
  await sizes.getByRole("button", { name: "Muito grande" }).click();
  check((await rootPx()) === 20, "muito grande: 20 px");
  check((await bodyPx()) > before * 1.2, "o texto do corpo cresce junto");
  await a.reload();
  check((await rootPx()) === 20, "o tamanho fica no aparelho");
  await a.goto(`${APP}/hoje`);
  check((await a.evaluate(() => document.documentElement.scrollWidth)) <= 390, "Hoje cabe em 390 px com o texto muito grande");
  await a.goto(`${APP}/configuracoes/aparencia`);
  await sizes.getByRole("button", { name: "Padrão" }).click();
  check((await rootPx()) === 16, "volta ao padrão");
  step("o tamanho do texto cresce, fica no aparelho e não quebra a tela");

  // ---------- janela abre com animação e continua usável ----------
  await a.emulateMedia({ reducedMotion: "no-preference" });
  await a.goto(`${APP}/tarefas`);
  await a.getByRole("main").getByRole("button", { name: /^Nova tarefa|Adicionar tarefa|Nova/ }).first().click();
  const dialog = a.getByRole("dialog").last();
  await dialog.waitFor();
  const name = await dialog.evaluate((el) => getComputedStyle(el).animationName);
  check(name === "sheet-in" || name === "window-in", "janela abre animada: " + name);
  await dialog.getByRole("button", { name: /Fechar/ }).first().click();
  await dialog.waitFor({ state: "hidden" });
  step("janelas abrem com animação e fecham normalmente");
});
