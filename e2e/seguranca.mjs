// Segurança da conta: trocar senha e e-mail, verificação em duas etapas.
import { randomBytes } from "node:crypto";
import { check, run, step, until } from "./harness.mjs";
import { enrollTotp, totp, verifyTotp } from "./totp.mjs";

await run(3170, async ({ APP, createUser, signedIn, device, submitLogin }) => {
  const A = await createUser("Teste Segurança");
  const a = await signedIn(A);
  await a.emulateMedia({ reducedMotion: "reduce" });
  const main = a.getByRole("main");

  // ---------- como chegar ----------
  await a.goto(`${APP}/configuracoes`);
  await main.getByRole("link", { name: /Segurança/ }).click();
  await a.waitForURL(`${APP}/configuracoes/seguranca`);
  await main.getByRole("heading", { name: "Trocar a senha" }).waitFor();
  step("Segurança fica em Configurações");

  // ---------- trocar a senha ----------
  const pwSection = main.getByRole("region", { name: "Trocar a senha" });
  const fresh = `Nova1!${randomBytes(9).toString("base64url")}`;
  const fill = async (current, password, confirmation) => {
    await pwSection.getByLabel("Senha de agora").fill(current);
    await pwSection.getByLabel("Senha nova", { exact: true }).fill(password);
    await pwSection.getByLabel("Repita a senha nova").fill(confirmation);
    await pwSection.getByRole("button", { name: "Trocar a senha" }).click();
  };
  await fill("errada", fresh, fresh);
  await pwSection.getByRole("alert").getByText("A senha de agora está errada.").waitFor();
  await fill(A.password, "fraca", "fraca");
  await pwSection.getByRole("alert").getByText("não cumpre", { exact: false }).waitFor();
  await fill(A.password, fresh, fresh + "x");
  await pwSection.getByRole("alert").getByText("não são iguais", { exact: false }).waitFor();
  await fill(A.password, A.password, A.password);
  await pwSection.getByRole("alert").getByText("diferente", { exact: false }).waitFor();
  await fill(A.password, fresh, fresh);
  await pwSection.getByText("Senha trocada.", { exact: false }).waitFor();
  const other = await device();
  await other.goto(`${APP}/entrar`);
  await submitLogin(other, { ...A, password: A.password });
  await other.getByRole("alert").waitFor();
  await other.goto(`${APP}/entrar`);
  await submitLogin(other, { ...A, password: fresh });
  await other.waitForURL(`${APP}/hoje`);
  await a.reload();
  await main.getByRole("heading", { name: "Trocar a senha" }).waitFor();
  step("a senha troca só com a de agora e as regras; a antiga deixa de valer");

  // ---------- trocar o e-mail (só as validações: um envio real iria a um endereço de teste) ----------
  const mailSection = main.getByRole("region", { name: "Trocar o e-mail" });
  await mailSection.getByText(A.email).waitFor();
  await mailSection.getByLabel("E-mail novo").fill("a@b");
  await mailSection.getByRole("button", { name: "Enviar o link" }).click();
  await mailSection.getByRole("alert").getByText("e-mail válido", { exact: false }).waitFor();
  await mailSection.getByLabel("E-mail novo").fill(A.email.toUpperCase());
  await mailSection.getByRole("button", { name: "Enviar o link" }).click();
  await mailSection.getByRole("alert").getByText("já é o seu e-mail", { exact: false }).waitFor();
  step("o e-mail pede um endereço válido e diferente do atual");

  // ---------- duas etapas ----------
  const secret = await enrollTotp(a, APP);
  await a.reload();
  await main.getByRole("region", { name: "Verificação em duas etapas" }).getByText("Ligada.").waitFor();
  const fresh2 = await device();
  await fresh2.goto(`${APP}/entrar`);
  await submitLogin(fresh2, { ...A, password: fresh });
  await fresh2.waitForURL(/\/verificar/);
  await fresh2.getByRole("heading", { name: "Verificação em duas etapas" }).waitFor();
  // Sem o código, nenhuma tela do aplicativo abre.
  for (const path of ["/hoje", "/tarefas", "/configuracoes"]) {
    await fresh2.goto(`${APP}${path}`);
    await fresh2.waitForURL(/\/verificar/);
  }
  await fresh2.getByLabel("Código", { exact: true }).fill("000000");
  await fresh2.getByRole("button", { name: "Verificar" }).click();
  await fresh2.getByRole("alert").getByText("Código incorreto", { exact: false }).waitFor();
  await fresh2.goto(`${APP}/verificar?proximo=https://example.org/x`);
  await verifyTotp(fresh2, secret);
  check(new URL(fresh2.url()).origin === new URL(APP).origin, "o destino fica no próprio aplicativo: " + fresh2.url());
  check(new URL(fresh2.url()).pathname === "/hoje", "endereço de fora vira Hoje: " + fresh2.url());
  await fresh2.goto(`${APP}/tarefas`);
  await fresh2.getByRole("heading", { name: "Tarefas" }).waitFor();
  step("com duas etapas ligadas, o login pede o código e só então abre o aplicativo");

  // ---------- desligar ----------
  await fresh2.goto(`${APP}/configuracoes/seguranca`);
  await fresh2.getByRole("button", { name: "Desligar" }).click();
  await fresh2.getByRole("region", { name: "Verificação em duas etapas" }).getByRole("button", { name: "Ligar", exact: true }).waitFor();
  const last = await device();
  await last.goto(`${APP}/entrar`);
  await submitLogin(last, { ...A, password: fresh });
  await last.waitForURL(`${APP}/hoje`);
  await until(async () => !/verificar/.test(last.url()), "entra sem o código depois de desligar");
  step("desligar volta ao login só com a senha");
});
