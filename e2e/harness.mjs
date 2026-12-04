import { appendFileSync } from "node:fs";
import { admin } from "./test-users.mjs";
import { cleanup } from "./cleanup.mjs";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { chromium } from "playwright-core";

export const remote = process.env.APP_URL;
export const SHOTS = process.env.SHOTS;
export const step = (name) => console.log("ok:", name);
export const check = (value, message) => {
  if (!value) throw new Error("falhou: " + message);
};
export const until = async (probe, message) => {
  for (let i = 0; i < 80; i++) {
    if (await probe().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("tempo esgotado: " + message);
};

export async function run(port, scenario) {
  const APP = remote ?? `http://localhost:${port}`;
  let server, browser;
  const state = { current: undefined };
  const users = [];
  const pageErrors = [];
  const db = new pg.Client({
    host: process.env.PGHOST, port: 5432, database: "postgres",
    user: process.env.PGUSER, password: process.env.PGPASSWORD, ssl: { rejectUnauthorized: false },
  });
  await db.connect();
  const rows = async (sql, params) => (await db.query(sql, params)).rows;

  // Os valores esperados nos roteiros antigos contam as contas até o fim do mês.
  const createUser = async (name, { horizon = "month_end", welcome = false } = {}) => {
    const email = `teste-e2e-${randomBytes(4).toString("hex")}@example.com`;
    const password = `Aa1!${randomBytes(12).toString("base64url")}`;
    const res = await admin("users", { method: "POST", body: JSON.stringify({ email, password, user_metadata: { display_name: name } }) });
    if (!res.ok) throw new Error(`criar usuário: ${res.status}`);
    const user = { id: (await res.json()).id, email, password, name };
    if (horizon) await rows("insert into money_settings (user_id, free_horizon) values ($1,$2)", [user.id, horizon]);
    // Os roteiros não passam pela recepção, a não ser que peçam.
    if (!welcome) await rows("update profiles set welcomed_at = now(), checklist_hidden = true where id = $1", [user.id]);
    users.push(user);
    return user;
  };
  const device = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light", acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.questions = [];
    page.on("dialog", (d) => {
      page.questions.push(d.message());
      // Anota onde se perguntou sobre descartar, para achar pergunta fora de hora.
      if (d.message().startsWith("Descartar") && port !== 3151) {
        appendFileSync("../descartes.log", `${port} ${new URL(page.url()).pathname}
`);
      }
      void d.accept().catch(() => {});
    });
    state.current = page;
    return page;
  };
  const submitLogin = async (page, user) => {
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Entrar" }).click();
  };
  const signedIn = async (user) => {
    const page = await device();
    await page.goto(`${APP}/entrar`);
    await submitLogin(page, user);
    await page.waitForURL(`${APP}/hoje`);
    return page;
  };

  try {
    if (!remote) {
      server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
        cwd: "C:/Projetos/aurevo/apps/web", stdio: "ignore",
      });
      await until(async () => (await fetch(`${APP}/entrar`)).ok, "servidor não subiu");
    }
    browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge" });
    await scenario({ APP, db, rows, createUser, device, submitLogin, signedIn, state });
    check(pageErrors.length === 0, "erros na página: " + pageErrors.join(" | "));
    console.log("TUDO OK");
  } catch (error) {
    console.log(error.message.split("\n").slice(0, 10).join("\n"));
    if (state.current) {
      console.log("tela:", state.current.url().replace(/AUR-\w+/, "AUR-…"));
      if (SHOTS) await state.current.screenshot({ path: `${SHOTS}/falha.png`, fullPage: true }).catch(() => {});
    }
    process.exitCode = 1;
  } finally {
    await browser?.close();
    if (server) {
      const closed = new Promise((r) => server.once("exit", r));
      server.kill();
      await closed;
    }
    await cleanup(db, users);
    await db.end();
  }
}

/** Seção da tela pelo título. */
export const section = (page, title) =>
  page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

/** Abre o modal do botão, ou o bloco recolhido, e devolve onde estão os campos. */
export async function reveal(scope, page, summary) {
  const button = scope.getByRole("button", { name: summary, exact: true });
  const folded = scope.locator("details").filter({ has: page.locator("summary").getByText(summary, { exact: true }) });
  await button.or(folded).first().waitFor();
  if (await button.count()) {
    await button.first().click();
    const dialog = page.getByRole("dialog").last();
    await dialog.waitFor();
    return dialog;
  }
  const details = scope
    .locator("details")
    .filter({ has: page.locator("summary").getByText(summary, { exact: true }) })
    .last();
  if ((await details.getAttribute("open")) === null) await details.locator("summary").first().click();
  return details;
}
