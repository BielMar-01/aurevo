import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" });
const out = [];
const ok = (c, m) => out.push((c ? "ok  " : "FALHA ") + m);
// celular
let ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
let p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("http://localhost:3100/hoje");
await p.getByRole("button", { name: "Menu", exact: true }).click();
const dlg = p.getByRole("dialog", { name: "Índice" });
ok(await dlg.isVisible(), "Menu abre o Índice no celular");
await dlg.getByPlaceholder("Buscar uma tela").fill("cartoes");
ok(await dlg.getByRole("link", { name: /Cartões/ }).isVisible(), "busca sem acento acha Cartões");
await dlg.getByRole("link", { name: /Cartões/ }).click();
await p.waitForURL("**/dinheiro/cartoes");
ok(!(await dlg.isVisible()), "Índice fecha ao navegar");
ok((await p.getByRole("banner").innerText()).includes("Finanças"), "cabeçalho mostra o capítulo");
await p.keyboard.press("Tab");
// teclado: Esc fecha
await p.getByRole("button", { name: "Menu", exact: true }).click();
await p.keyboard.press("Escape");
ok(!(await dlg.isVisible()), "Esc fecha o Índice");
const w = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
ok(w, "sem rolagem lateral a 390");
// 768: barra de baixo
await p.setViewportSize({ width: 768, height: 1024 });
ok(await p.getByRole("navigation", { name: "Barra de baixo" }).isVisible(), "768 usa barra de baixo");
await p.setViewportSize({ width: 999, height: 800 });
ok(await p.getByRole("navigation", { name: "Barra de baixo" }).isVisible(), "999 ainda barra de baixo");
await p.setViewportSize({ width: 1000, height: 800 });
ok(await p.getByRole("navigation", { name: "Principal" }).isVisible(), "1000 usa menu lateral");
// recolher e persistir
await p.getByRole("button", { name: "Recolher o menu lateral" }).click();
const lw = await p.evaluate(() => document.querySelector('nav[aria-label="Principal"]').getBoundingClientRect().width);
ok(lw === 76, "recolhido vira coluna de ícones de 76px: " + lw);
await p.reload();
ok(await p.evaluate(() => document.documentElement.dataset.menu) === "closed", "recolhido persiste após recarregar");
// tema
await p.getByRole("button", { name: "Alternar entre claro e escuro" }).click();
ok(await p.evaluate(() => document.documentElement.dataset.theme) === "dark", "botão de tema alterna");
ok(errs.length === 0, "sem erros de página " + errs.join("|"));
console.log(out.join("\n"));
await b.close();
