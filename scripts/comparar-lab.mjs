// Gabarito da repaginação: captura a mesma tela no Aurevo-Lab (referência) e no app, nas 9 larguras,
// nos dois temas, e relata rolagem lateral e erros de página.
//   node scripts/comparar-lab.mjs [rotas] [larguras] [temas]
//   ex.: node scripts/comparar-lab.mjs /hoje,/tarefas 390,1440 claro
// Variáveis: APP (padrão http://localhost:3100), OUT (padrão docs/redesign/capturas, fora do Git),
//            ESPERA (ms depois de carregar, padrão 600).
// O Lab é servido por Aurevo-Lab/server.cjs na porta 43180 (subido aqui se ainda não estiver no ar).
// Use o Chrome instalado (playwright-core não baixa navegador). No Git Bash: MSYS_NO_PATHCONV=1.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const ROUTES = (process.argv[2] ?? "/hoje,/tarefas,/listas,/dinheiro,/treinos,/espacos,/configuracoes").split(",");
const WIDTHS = (process.argv[3] ?? "320,360,390,412,768,1024,1280,1440,1920").split(",").map(Number);
const THEMES = (process.argv[4] ?? "claro,escuro").split(",");
const APP = process.env.APP ?? "http://localhost:3100";
const LAB = "http://127.0.0.1:43180";
const OUT = process.env.OUT ?? "docs/redesign/capturas";
const WAIT = Number(process.env.ESPERA ?? 600);
mkdirSync(OUT, { recursive: true });

async function labUp() {
  try { return (await fetch(LAB)).ok; } catch { return false; }
}
let server;
if (!(await labUp())) {
  server = spawn("node", ["server.cjs", "43180"], { cwd: "Aurevo-Lab", stdio: "ignore" });
  for (let i = 0; i < 20 && !(await labUp()); i++) await new Promise((r) => setTimeout(r, 250));
}

const browser = await chromium.launch({ channel: "chrome" });
const name = (route) => (route === "/" ? "inicio" : route.slice(1).replace(/\//g, "-"));
let problems = 0;
for (const theme of THEMES) {
  for (const width of WIDTHS) {
    const height = width < 600 ? 800 : width < 1100 ? 900 : 1000;
    for (const [side, base] of [["lab", LAB], ["app", APP]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme === "claro" ? "light" : "dark" });
      await ctx.addInitScript((t) => { if (!location.port || location.port !== "43180") localStorage.setItem("aurevo-theme", t); }, theme === "claro" ? "light" : "dark");
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
      for (const route of ROUTES) {
        const url = side === "lab" ? `${base}/#${route}` : base + route;
        await page.goto(url, { waitUntil: "networkidle" });
        if (side === "lab") {
          await page.evaluate((dark) => { if (typeof prefs !== "undefined" && prefs.dark !== dark) themeChange(); }, theme === "escuro");
        }
        await page.waitForTimeout(WAIT);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const file = `${OUT}/${name(route)}-${width}-${theme}-${side}.png`;
        await page.screenshot({ path: file, fullPage: true });
        const bad = overflow > 0 || errors.length > 0;
        if (bad) problems++;
        console.log(bad ? "PROBLEMA" : "ok", side, route, width, theme, overflow > 0 ? `rolagem lateral ${overflow}px` : "", errors.splice(0).join(" | "));
      }
      await ctx.close();
    }
  }
}
await browser.close();
server?.kill();
console.log(problems ? `${problems} problema(s)` : "sem problemas");
process.exit(problems ? 1 : 0);
