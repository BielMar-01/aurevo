// Abrir e fechar os modais de inclusão.

/** O modal aberto, abrindo pelo botão se ainda não estiver. */
export async function openModal(page, button, title = button, scope = page) {
  const dialog = page.getByRole("dialog", { name: title, exact: typeof title === "string" });
  if ((await dialog.count()) === 0) {
    await scope.getByRole("button", { name: button, exact: true }).first().click();
  }
  await dialog.waitFor();
  return dialog;
}

export const taskModal = (page) => openModal(page, "Nova tarefa");
export const habitModal = (page) => openModal(page, "Novo hábito ou meta");
export const itemModal = (page) => openModal(page, "Adicionar item", /^Novo item: /);

export async function closeModal(page) {
  const dialogs = page.getByRole("dialog");
  // Pode haver um modal sobre o outro: fecha do de cima para o de baixo.
  for (let open = await dialogs.count(); open > 0; open = await dialogs.count()) {
    await dialogs.last().getByRole("button", { name: "Fechar", exact: true }).click();
    await dialogs.nth(open - 1).waitFor({ state: "detached" });
    await historySettled(page);
  }
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Abre os detalhes de uma linha e devolve o modal. */
export async function openRow(scope, page, title) {
  await scope.getByRole("button", { name: new RegExp(`^Detalhes de ${escape(title)}\\. `) }).first().click();
  const dialog = page.getByRole("dialog").last();
  await dialog.waitFor();
  return dialog;
}

/** Os detalhes de uma tarefa, onde ficam editar, adiar e excluir. */
export const openTask = (page, title) => openRow(page.getByRole("main"), page, title);

/**
 * O histórico acompanha os modais logo depois de eles abrirem ou fecharem. Um roteiro é rápido o
 * bastante para pedir outra página no meio disso; uma pessoa não.
 */
export async function historySettled(page) {
  for (let i = 0; i < 80; i++) {
    const ok = await page
      .evaluate(() => (history.state?.aurevoModal ?? 0) === document.querySelectorAll("dialog[open]").length)
      .catch(() => false);
    if (ok) return;
    await page.waitForTimeout(100);
  }
}

/** Espera o modal de cima fechar, ficando "left" abertos. */
export async function dialogsLeft(page, left) {
  for (let i = 0; i < 80; i++) {
    if ((await page.getByRole("dialog").count()) === left) return historySettled(page);
    await page.waitForTimeout(250);
  }
  throw new Error(`esperava ${left} modais abertos`);
}

/** Paga ou recebe: o botão da linha abre o modal, e lá se confirma. */
export async function settle(scope, page, name, confirm = "Confirmar pagamento") {
  await scope.getByRole("button", { name, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: confirm, exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
}

/** Preenche e envia o lançamento no modal. */
export const entrySheet = (page) => page.getByRole("dialog");
