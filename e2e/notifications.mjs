// Avisos de ponta a ponta, com inscrição e entrega reais no serviço de push do navegador.
// Precisa das três variáveis dos avisos no ambiente (as mesmas do app que está sendo testado).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { check, reveal, run, section, SHOTS, step, until } from "./harness.mjs";

const SECRET = process.env.NOTIFICATIONS_DISPATCH_SECRET;
if (!SECRET) throw new Error("faltam as variáveis dos avisos");
const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const profile = mkdtempSync(join(tmpdir(), "aurevo-avisos-"));
let persistent;

try {
  await run(3137, async ({ APP, rows, createUser, device, submitLogin, state }) => {
    const A = await createUser("Teste Aviso A");
    const B = await createUser("Teste Aviso B");
    const count = async (sql, params) => (await rows(`select count(*)::int n from (${sql}) q`, params))[0].n;
    const subs = () => count("select 1 from push_subscriptions where user_id=$1", [A.id]);

    // Push não existe em janela anônima: este aparelho usa um perfil de verdade.
    persistent = await chromium.launchPersistentContext(profile, {
      channel: "msedge", viewport: { width: 390, height: 844 }, colorScheme: "light",
      ignoreDefaultArgs: ["--disable-background-networking", "--disable-component-update"],
    });
    const a = persistent.pages()[0] ?? (await persistent.newPage());
    a.setDefaultTimeout(30_000);
    const errors = [];
    a.on("pageerror", (e) => errors.push(e.message));
    a.on("dialog", (d) => void d.accept());
    state.current = a;
    await a.goto(`${APP}/entrar`);
    await submitLogin(a, A);
    await a.waitForURL(`${APP}/hoje`);

    // ---------- o convite para ativar (RN-113) ----------
    await a.getByText("Nada para hoje.").waitFor();
    const prompt = a.getByText("Quer ser avisado antes de uma conta ou tarefa vencer?");
    check((await prompt.count()) === 0, "sem nada no app, não pergunta");
    await a.goto(`${APP}/tarefas`);
    await a.getByLabel("Nova tarefa").fill("Pagar o condomínio");
    const form = a.locator("form").filter({ has: a.getByLabel("Nova tarefa") });
    await form.getByLabel(/Prazo|Data/).first().fill(today);
    await form.getByRole("button", { name: "Adicionar" }).click();
    await a.getByText("Pagar o condomínio").first().waitFor();
    await a.goto(`${APP}/hoje`);
    await prompt.waitFor();
    check((await a.evaluate(() => Notification.permission)) !== "granted", "nada pedido sozinho");
    await a.getByRole("button", { name: "Agora não" }).click();
    await prompt.waitFor({ state: "detached" });
    await a.reload();
    await a.getByText("Pagar o condomínio").first().waitFor();
    await a.waitForTimeout(500);
    check((await prompt.count()) === 0, "não insiste");
    await until(async () => (await count("select 1 from items where owner_id=$1 and due_at is not null", [A.id])) === 1, "tarefa no banco");
    step("o convite só aparece depois do uso, não pede permissão e pode ser dispensado");

    // ---------- preferências ----------
    await a.goto(`${APP}/espacos`);
    await a.getByRole("link", { name: /^Avisos/ }).click();
    await a.waitForURL(`${APP}/avisos`);
    const prefs = section(a, "O que avisar");
    check(!(await prefs.getByLabel("Mostrar valores em reais nos avisos").isChecked()), "valores escondidos por padrão");
    check((await prefs.getByLabel("Silêncio começa às").inputValue()) === "22", "silêncio começa às 22h");
    check((await prefs.getByLabel("Silêncio termina às").inputValue()) === "8", "silêncio termina às 8h");
    check((await prefs.getByLabel("Resumo do fim do dia").inputValue()) === "", "resumo do dia começa desligado");
    await prefs.getByLabel("Resumo do fim do dia").selectOption("20");
    await prefs.getByLabel("Hábitos", { exact: true }).uncheck();
    for (const label of ["Silêncio começa às", "Silêncio termina às", "Lembrar contas e tarefas às"]) {
      await prefs.getByLabel(label).selectOption("0");
    }
    await prefs.getByRole("button", { name: "Salvar preferências" }).click();
    await prefs.getByText("Preferências salvas.").waitFor();
    const [saved] = await rows("select * from notification_settings where user_id=$1", [A.id]);
    check(saved.types_off.join() === "habits" && saved.quiet_start === 0 && saved.reminder_hour === 0 && !saved.show_values && saved.day_summary_hour === 20, "gravado");
    await a.reload();
    check(!(await prefs.getByLabel("Hábitos", { exact: true }).isChecked()), "continua desmarcado");
    check((await prefs.getByLabel("Resumo do fim do dia").inputValue()) === "20", "o resumo do dia volta com 20h");
    step("preferências: padrões, gravação e volta com o que foi salvo");

    // ---------- ativar e testar, com entrega real ----------
    const received = () =>
      a.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        return (await registration?.getNotifications())?.map((n) => `${n.title} | ${n.body} | ${n.data?.url}`) ?? [];
      });
    await persistent.grantPermissions(["notifications"], { origin: APP });
    await a.reload();
    const panel = () => section(a, "Neste aparelho");
    await panel().getByRole("button", { name: "Ativar avisos neste aparelho" }).click();
    await panel().getByText("Avisos ativados neste aparelho.").first().waitFor();
    check((await subs()) === 1, "inscrição gravada");
    if (SHOTS) await a.screenshot({ path: `${SHOTS}/avisos.png`, fullPage: true });
    await panel().getByRole("button", { name: "Enviar aviso de teste" }).click();
    await panel().getByText("Aviso de teste enviado.").waitFor();
    await until(async () => (await received()).some((n) => n.includes("Aviso de teste")), "o teste chegou ao navegador");
    step("ativa neste aparelho e o aviso de teste chega de verdade");

    // ---------- entrega ----------
    const dispatch = (header) =>
      a.request.post(`${APP}/api/notifications/dispatch`, { headers: header ? { "x-aurevo-dispatch": header } : {} });
    for (const header of [undefined, "errado", `${SECRET}x`]) {
      check((await dispatch(header)).status() === 403, "sem o segredo certo: 403");
    }
    const first = await (await dispatch(SECRET)).json();
    check(first.claimed >= 1 && first.sent >= 1, "entregou: " + JSON.stringify(first));
    await until(
      async () => (await received()).includes("Tarefas de hoje | 1 tarefa para hoje: Pagar o condomínio. | /tarefas"),
      "o lembrete chegou: " + (await received()).join(" || "),
    );
    check((await count("select 1 from notifications where user_id=$1 and sent_at is not null", [A.id])) === 1, "marcado como enviado");
    const again = await (await dispatch(SECRET)).json();
    check((await count("select 1 from notifications where user_id=$1", [A.id])) === 1 && again.sent === 0, "não repete: " + JSON.stringify(again));
    step("só entrega com o segredo, chega ao aparelho e não repete");

    await a.goto(`${APP}/espacos`);
    await a.getByRole("button", { name: "Criar espaço da Família" }).click();
    const family = section(a, "Família");
    await family.getByRole("button", { name: "Convidar membro" }).click();
    const code = (await family.locator('p[data-invite="member"]').innerText()).trim();
    const b = await device();
    await b.goto(`${APP}/convite/${code}`);
    await b.waitForURL(`${APP}/entrar`);
    await submitLogin(b, B);
    await b.waitForURL(`${APP}/convite/${code}`);
    await b.getByRole("button", { name: "Entrar na Família" }).click();
    await b.waitForURL(`${APP}/espacos`);
    await dispatch(SECRET);
    await until(
      async () => (await received()).includes("Convite aceito | Teste Aviso B entrou na sua Família. | /espacos"),
      "aviso do convite: " + (await received()).join(" || "),
    );
    step("convite aceito avisa quem convidou");

    // ---------- modo criança e saída ----------
    state.current = a;
    const kids = `${APP}/espacos/familia/kids`;
    await a.goto(kids);
    const profiles = section(a, "Perfis de criança");
    await profiles.getByLabel("Nome ou apelido").fill("Lia");
    await profiles.getByLabel(/Sou responsável legal/).check();
    await profiles.getByRole("button", { name: "Criar perfil" }).click();
    const pin = await reveal(section(a, "PIN do responsável"), a, "Criar PIN");
    await pin.getByLabel("Novo PIN (4 números)").fill("1357");
    await pin.getByLabel("Repita o PIN").fill("1357");
    await pin.getByRole("button", { name: "Salvar PIN" }).click();
    // O título do bloco muda ao salvar: procurar na seção, não pelo título antigo.
  await section(a, "PIN do responsável").getByText("PIN salvo.").waitFor();
    await section(a, "Lia").getByRole("button", { name: "Entrar no modo criança" }).click();
    await a.waitForURL(`${APP}/kids`);
    await a.getByRole("heading", { name: "Lia", exact: true }).waitFor();
    check((await subs()) === 0, "no modo criança não recebe");
    check((await a.evaluate(async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null)) === null, "navegador sem inscrição");
    const exit = await reveal(a, a, "Sou responsável");
    await exit.getByLabel("PIN", { exact: true }).fill("1357");
    await exit.getByRole("button", { name: "Voltar ao modo adulto" }).click();
    await a.waitForURL(kids);
    await until(async () => (await subs()) === 1, "religou ao voltar");
    step("modo criança desliga os avisos no aparelho e a volta do adulto religa");

    await a.goto(`${APP}/avisos`);
    await panel().getByRole("button", { name: "Desativar neste aparelho" }).click();
    await panel().getByRole("button", { name: "Ativar avisos neste aparelho" }).waitFor();
    check((await subs()) === 0, "desativado no servidor");
    await panel().getByRole("button", { name: "Ativar avisos neste aparelho" }).click();
    await panel().getByRole("button", { name: "Desativar neste aparelho" }).waitFor();
    check((await subs()) === 1, "ativado de novo");
    await a.goto(`${APP}/espacos`);
    await a.getByRole("button", { name: "Sair da conta" }).click();
    await a.waitForURL(`${APP}/entrar`);
    check((await subs()) === 0, "sair da conta tira o aparelho");
    check((await a.evaluate(async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null)) === null, "sem inscrição no navegador");
    check(errors.length === 0, "erros na página: " + errors.join(" | "));
    step("desativar e sair da conta tiram o aparelho");
  });
} finally {
  await persistent?.close().catch(() => {});
  rmSync(profile, { recursive: true, force: true });
}
