// Capturas por tamanho e tema, com o app local em modo demonstração (sem Supabase).
//   NEXT_PUBLIC_SUPABASE_URL="" NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="" SUPABASE_SERVICE_ROLE_KEY="" pnpm --filter @aurevo/web exec next build
//   pnpm --filter @aurevo/web exec next start -p 3100   (em outro terminal)
//   node scripts/capturas.mjs [pasta] [rotas separadas por vírgula]
// Usa o Chrome instalado (playwright-core não baixa navegador).
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "docs/design/depois";
const routes = (process.argv[3] ?? "/,/entrar,/hoje,/planos,/offline").split(",");
const SIZES = { celular: [390, 844], tablet: [768, 1024], desktop: [1280, 800] };
const base = process.env.BASE ?? "http://localhost:3100";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
for (const theme of ["claro", "escuro"]) {
  for (const [name, [width, height]] of Object.entries(SIZES)) {
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme === "claro" ? "light" : "dark" });
    await ctx.addInitScript((t) => localStorage.setItem("aurevo-theme", t), theme === "claro" ? "light" : "dark");
    const page = await ctx.newPage();
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const file = `${out}/${route === "/" ? "inicio" : route.slice(1).replace(/\//g, "-")}-${name}-${theme}.png`;
      await page.screenshot({ path: file });
      console.log(overflow > 0 ? "ROLAGEM LATERAL" : "ok", overflow, file);
    }
    await ctx.close();
  }
}
await browser.close();
